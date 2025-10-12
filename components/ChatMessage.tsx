
import React, { useRef, useEffect, useState } from 'react';
import { ChatMessage, Part, SolvedQuestion, FinalAnswerSet, SolvedPart, FinalAnswer } from '../types';
import { NovaIcon, CheckCircleIcon, ChevronDownIcon } from './Icons';

// This function parses a custom markdown dialect that also supports LaTeX via MathJax.
// It works by temporarily replacing math and code blocks with unique placeholders,
// processing the markdown, and then re-injecting the original math/code blocks.
// This prevents the markdown parser from interfering with LaTeX syntax (e.g., `_` for subscripts).
const parseMarkdown = (text: string) => {
    if (!text) return { __html: '' };
    const placeholders = new Map<string, string>();
    const addPlaceholder = (content: string) => {
        const key = `__PLACEHOLDER_${placeholders.size}__`;
        placeholders.set(key, content);
        return key;
    };

    let tempText = text;

    // 1. Protect content that should not be parsed as markdown.
    // Order is important: handle larger/more specific blocks first.
    tempText = tempText
        // Multi-line code blocks
        .replace(/```([\s\S]*?)```/g, (match) => addPlaceholder(match))
        // Display math
        .replace(/\$\$([\s\S]*?)\$\$/g, (match) => addPlaceholder(match))
        // Inline math. A simpler regex is used for better compatibility.
        .replace(/\$([^$\n]+?)\$/g, (match) => addPlaceholder(match))
        // Inline code
        .replace(/`([^`]+?)`/g, (match) => addPlaceholder(match));

    // 2. Process markdown on the remaining text.
    const processInlineMarkdown = (line: string) => {
        return line
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>');
    };

    let html = tempText
        .split('\n\n') // Split into paragraphs/blocks
        .map(block => {
            block = block.trim();
            if (!block) return '';

            const isUnorderedList = block.match(/^\s*(\*|-)\s/m);
            const isOrderedList = block.match(/^\s*\d+\.\s/m);

            // Handle lists (both ordered and unordered) with multi-line items
            if (isUnorderedList || isOrderedList) {
                const lines = block.split('\n');
                let listHtml = '';
                let currentItemContent = '';

                const commitCurrentItem = () => {
                    if (currentItemContent) {
                        const processedItem = processInlineMarkdown(currentItemContent.trim());
                        listHtml += `<li>${processedItem.replace(/\n/g, ' ')}</li>`;
                        currentItemContent = '';
                    }
                };

                for (const line of lines) {
                    // Regex to match the start of a list item (ordered or unordered)
                    const listItemMatch = line.match(/^\s*(?:(?:\*|-)|(?:\d+\.))\s+(.*)/);
                    if (listItemMatch) {
                        commitCurrentItem();
                        currentItemContent = listItemMatch[1]; // content is in the first capture group
                    } else if (currentItemContent) {
                        // This line is a continuation of the previous list item, preserve the newline
                        currentItemContent += '\n' + line.trim();
                    }
                }
                commitCurrentItem(); // Commit the last item

                const listTag = isUnorderedList ? 'ul' : 'ol';
                const listClasses = isUnorderedList 
                    ? 'list-disc list-inside space-y-1 my-2' 
                    : 'list-decimal list-inside space-y-1 my-2';
                
                return `<${listTag} class="${listClasses}">${listHtml}</${listTag}>`;
            }

            // Handle paragraphs, joining internal newlines with a space for natural flow.
            const processedBlock = processInlineMarkdown(block);
            return `<p class="leading-relaxed">${processedBlock.replace(/\n/g, ' ')}</p>`;
        })
        .join('');

    // 3. Restore placeholders with their final HTML representation.
    placeholders.forEach((value, key) => {
        let replacementContent: string;
        if (value.startsWith('```')) {
            const code = value.slice(3, -3).replace(/</g, '&lt;').replace(/>/g, '&gt;').trim();
            replacementContent = `<pre class="bg-card-secondary rounded-md p-3 my-2 overflow-x-auto"><code>${code}</code></pre>`;
        } else if (value.startsWith('`')) {
            const code = value.slice(1, -1);
            replacementContent = `<code class="bg-card-secondary rounded px-1 py-0.5 text-red-500">${code}</code>`;
        } else {
            // This is a MathJax block. Restore it as-is.
            replacementContent = value;
        }
        
        html = html.replace(key, () => replacementContent);
    });


    return { __html: html };
};


const ChatMessageContent: React.FC<{ part: Part, isStreaming?: boolean }> = ({ part, isStreaming }) => {
    const contentRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const MathJax = (window as any).MathJax;
        if (contentRef.current && part.text && !isStreaming && MathJax?.typesetPromise) {
            MathJax.typesetPromise([contentRef.current]).catch((err: any) => {
                console.error("MathJax typesetting failed:", err);
            });
        }
    }, [part.text, isStreaming]);

    if (part.inlineData) {
        return (
            <img
                src={`data:${part.inlineData.mimeType};base64,${part.inlineData.data}`}
                alt="Uploaded content"
                className="max-w-xs rounded-lg mt-2 shadow-md"
            />
        );
    }
    if (part.text) {
        return <div ref={contentRef} dangerouslySetInnerHTML={parseMarkdown(part.text)} />;
    }
    return null;
};

const thinkingMessages = [
    "Đang suy nghĩ...",
    "Phân tích câu hỏi...",
    "Tham khảo kiến thức...",
    "Sắp xếp ý tưởng...",
    "Chuẩn bị câu trả lời..."
];

const ThinkingIndicator: React.FC = () => {
    const [message, setMessage] = useState(thinkingMessages[0]);

    useEffect(() => {
        const interval = setInterval(() => {
            setMessage(prev => {
                const currentIndex = thinkingMessages.indexOf(prev);
                const nextIndex = (currentIndex + 1) % thinkingMessages.length;
                return thinkingMessages[nextIndex];
            });
        }, 1500);

        return () => clearInterval(interval);
    }, []);
    
    return (
        <div className="flex items-center space-x-2 text-text-secondary/90">
            <div className="flex items-center space-x-1.5">
                <div className="w-2 h-2 bg-current rounded-full animate-pulse [animation-delay:-0.3s]"></div>
                <div className="w-2 h-2 bg-current rounded-full animate-pulse [animation-delay:-0.15s]"></div>
                <div className="w-2 h-2 bg-current rounded-full animate-pulse"></div>
            </div>
            <span className="text-sm transition-opacity duration-300">{message}</span>
        </div>
    );
};

const multiAIThinkingMessages = [
    "Gửi yêu cầu đến 3 mô hình AI...",
    "Gemini, OpenAI, và DeepSeek đang phân tích...",
    "Tổng hợp và đánh giá các câu trả lời...",
    "Hoàn thiện câu trả lời cuối cùng...",
];

const MultiAIThinkingIndicator: React.FC = () => {
    const [message, setMessage] = useState(multiAIThinkingMessages[0]);

    useEffect(() => {
        const interval = setInterval(() => {
            setMessage(prev => {
                const currentIndex = multiAIThinkingMessages.indexOf(prev);
                // Stop cycling once it reaches the last message
                if (currentIndex >= multiAIThinkingMessages.length - 1) {
                    clearInterval(interval);
                    return prev;
                }
                return multiAIThinkingMessages[currentIndex + 1];
            });
        }, 3000); // Slower interval for more complex steps

        return () => clearInterval(interval);
    }, []);

    return (
        <div className="flex items-center space-x-2 text-text-secondary/90">
            <div className="flex items-center space-x-1.5">
                <div className="w-2 h-2 bg-current rounded-full animate-pulse [animation-delay:-0.3s]"></div>
                <div className="w-2 h-2 bg-current rounded-full animate-pulse [animation-delay:-0.15s]"></div>
                <div className="w-2 h-2 bg-current rounded-full animate-pulse"></div>
            </div>
            <span className="text-sm transition-opacity duration-300">{message}</span>
        </div>
    );
};


const PageProcessingIndicator: React.FC<{ text: string }> = ({ text }) => {
    return (
        <div className="flex items-center space-x-2 text-text-secondary/90 mb-4">
            <div className="flex items-center space-x-1.5">
                <div className="w-2 h-2 bg-current rounded-full animate-pulse [animation-delay:-0.3s]"></div>
                <div className="w-2 h-2 bg-current rounded-full animate-pulse [animation-delay:-0.15s]"></div>
                <div className="w-2 h-2 bg-current rounded-full animate-pulse"></div>
            </div>
            <span className="text-sm">{text}</span>
        </div>
    );
};

const PartDisplay: React.FC<{ part: SolvedPart, isActive: boolean }> = ({ part, isActive }) => {
    const [isExpanded, setIsExpanded] = useState(isActive);
    const partRef = useRef<HTMLDivElement>(null);
    const wasActive = useRef(isActive);

    useEffect(() => {
        if (partRef.current && (window as any).MathJax?.typesetPromise) {
            (window as any).MathJax.typesetPromise([partRef.current]);
        }
    }, [part.steps, part.answer, isExpanded]);

    useEffect(() => {
        if (wasActive.current && !isActive) {
            setIsExpanded(false);
        } else if (isActive) {
            setIsExpanded(true);
        }
        wasActive.current = isActive;
    }, [isActive]);

    const containerClasses = [
        'transition-colors duration-300 rounded-md border border-border',
        isActive ? 'bg-card-secondary/80' : 'bg-card-secondary/40',
        part.isComplete && !isExpanded ? 'opacity-80' : ''
    ].join(' ');

    return (
        <div ref={partRef} className={containerClasses}>
            <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="w-full text-left flex items-center justify-between p-2.5 hover:bg-card-secondary/60"
                aria-expanded={isExpanded}
            >
                <div className="flex items-center gap-2">
                   {part.isComplete && <CheckCircleIcon className="w-5 h-5 text-emerald-500" />}
                   <h4 className="font-semibold text-text-primary text-sm">
                     Phần {part.number}
                   </h4>
                </div>
                <ChevronDownIcon className={`w-5 h-5 text-text-secondary transition-transform duration-300 shrink-0 ${isExpanded ? 'rotate-180' : ''}`} />
            </button>
            <div className={`grid transition-all duration-500 ease-in-out ${isExpanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                <div className="overflow-hidden">
                    <div className="px-3 pb-3 pt-1">
                        {part.steps && (
                            <div className="pl-2.5 border-l-2 border-primary/40 mb-3 text-sm" dangerouslySetInnerHTML={parseMarkdown(part.steps)} />
                        )}
                        {part.answer && (
                            <div>
                                <h5 className="font-semibold text-text-secondary text-xs mb-1">Đáp án:</h5>
                                <div className="text-text-primary text-sm" dangerouslySetInnerHTML={parseMarkdown(part.answer)} />
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};


const QuestionDisplay: React.FC<{ question: SolvedQuestion, isActive: boolean, initiallyExpanded: boolean }> = ({ question, initiallyExpanded, isActive }) => {
    const [isExpanded, setIsExpanded] = useState(initiallyExpanded);
    const questionRef = useRef<HTMLDivElement>(null);
    const uniqueId = `${question.test_code || ''}-${question.number}`;
    const wasActive = useRef(isActive);
    
    useEffect(() => {
        if (questionRef.current && (window as any).MathJax?.typesetPromise) {
            (window as any).MathJax.typesetPromise([questionRef.current]);
        }
    }, [question.steps, question.answer, isExpanded]);
    
    useEffect(() => {
        if (wasActive.current && !isActive) {
            setIsExpanded(false);
        } else if (isActive) {
            setIsExpanded(true);
        }
        wasActive.current = isActive;
    }, [isActive]);

    let activePartIndex = -1;
    if (isActive && question.parts) {
        for (let i = question.parts.length - 1; i >= 0; i--) {
            if (!question.parts[i].isComplete) {
                activePartIndex = i;
                break;
            }
        }
    }
    
    const containerClasses = [
        'transition-colors duration-300',
        isActive ? 'bg-card-secondary/60' : '',
        question.isComplete && !isExpanded ? 'opacity-70' : ''
    ].join(' ');

    return (
        <div ref={questionRef} className={containerClasses}>
            <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="w-full text-left flex items-center justify-between p-3 hover:bg-card-secondary/30"
                aria-expanded={isExpanded}
                aria-controls={`solution-content-${uniqueId}`}
            >
                <div className="flex items-center gap-3">
                   {question.isComplete && <CheckCircleIcon className="w-6 h-6 text-emerald-500" />}
                   <h3 className="font-bold text-text-primary">
                     {question.test_code && <span className="font-normal text-text-secondary text-sm mr-2">Mã đề {question.test_code}</span>}
                     Câu {question.number}
                   </h3>
                </div>
                <div className="flex items-center gap-3">
                    {!isExpanded && (question.steps || (question.parts && question.parts.length > 0)) && (
                        <div className="text-sm font-medium text-text-secondary">Xem lời giải</div>
                    )}
                    <ChevronDownIcon className={`w-5 h-5 text-text-secondary transition-transform duration-300 shrink-0 ${isExpanded ? 'rotate-180' : ''}`} />
                </div>
            </button>
            <div 
                id={`solution-content-${uniqueId}`}
                className={`grid transition-all duration-500 ease-in-out ${isExpanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
            >
                <div className="overflow-hidden">
                    <div className="px-4 pb-4 pt-1">
                        {question.steps && (
                            <div className="pl-3 border-l-2 border-primary/50 mb-4" dangerouslySetInnerHTML={parseMarkdown(question.steps)} />
                        )}
                        
                        {question.parts && question.parts.length > 0 && (
                            <div className="space-y-2 my-2">
                                {question.parts.map((part, index) => (
                                    <PartDisplay 
                                        key={part.number || index} 
                                        part={part}
                                        isActive={index === activePartIndex}
                                    />
                                ))}
                            </div>
                        )}

                        {question.answer && (
                            <div className="mt-4">
                                <h4 className="font-semibold text-text-secondary text-sm mb-1">Đáp án:</h4>
                                <div className="text-text-primary" dangerouslySetInnerHTML={parseMarkdown(question.answer)} />
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

const SolutionContent: React.FC<{ solution: { questions: SolvedQuestion[] }, isStreaming: boolean }> = ({ solution, isStreaming }) => {
    let activeQuestionIndex = -1;
    if (isStreaming) {
        for (let i = solution.questions.length - 1; i >= 0; i--) {
            if (!solution.questions[i].isComplete) {
                activeQuestionIndex = i;
                break;
            }
        }
    }

    return (
        <div className="border border-border rounded-lg overflow-hidden divide-y divide-border">
            {solution.questions.map((q, index) => (
                <QuestionDisplay 
                    key={`${q.test_code || ''}-${q.number || index}`} 
                    question={q} 
                    isActive={index === activeQuestionIndex}
                    initiallyExpanded={index === activeQuestionIndex}
                />
            ))}
        </div>
    );
};

const FinalAnswerItem: React.FC<{ item: FinalAnswer }> = ({ item }) => {
    const answerRef = useRef<HTMLSpanElement>(null);

    useEffect(() => {
        const MathJax = (window as any).MathJax;
        if (answerRef.current && item.answer && MathJax?.typesetPromise) {
            MathJax.typesetPromise([answerRef.current]).catch((err: any) => {
                console.error("MathJax typesetting failed:", err);
            });
        }
    }, [item.answer]);

    return (
        <div className="flex items-baseline">
            <span className="font-semibold text-text-secondary mr-2 shrink-0">{item.number}.</span>
            <span ref={answerRef} className="font-bold text-text-primary" dangerouslySetInnerHTML={parseMarkdown(item.answer)} />
        </div>
    );
};

const FinalAnswerContent: React.FC<{ finalAnswers: FinalAnswerSet }> = ({ finalAnswers }) => {
    if (!finalAnswers || finalAnswers.answers.length === 0) {
        return null;
    }
    return (
        <div className="w-full">
            <h3 className="font-bold text-lg mb-4 text-center">{finalAnswers.title || "Bảng Đáp Án"}</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-6 gap-y-3">
                {finalAnswers.answers.map((item, index) => (
                    <FinalAnswerItem key={index} item={item} />
                ))}
            </div>
        </div>
    );
};


const ChatMessageComponent: React.FC<{ message: ChatMessage }> = ({ message }) => {
  const isUser = message.role === 'user';
  const bubbleClasses = isUser
    ? 'bg-primary text-primary-text self-end rounded-t-2xl rounded-bl-2xl'
    : 'bg-card text-text-primary self-start rounded-t-2xl rounded-br-2xl border border-border';
  const containerClasses = isUser ? 'justify-end' : 'justify-start items-start';

  const isSolutionEmpty = !message.solution || message.solution.questions.length === 0;
  const isFinalAnswersEmpty = !message.finalAnswers || message.finalAnswers.answers.length === 0;
  
  // A more robust check for any actual content. It checks for non-whitespace text across all parts,
  // any image data, or any structured solution/answer data. This prevents the thinking indicator
  // from getting stuck if the stream sends empty initial text chunks.
  const hasAnyContent = 
    message.parts.some(p => (p.text && p.text.trim() !== '') || p.inlineData) ||
    !isSolutionEmpty ||
    !isFinalAnswersEmpty;

  const showThinkingIndicator = message.role === 'model' && message.isStreaming && !hasAnyContent;
  
  const pageProcessingText = message.isStreaming && message.parts[0]?.text?.startsWith('Đang xử lý trang') ? message.parts[0].text : null;

  // Filter out the processing text part so it's not rendered by ChatMessageContent
  const contentParts = pageProcessingText 
    ? message.parts.filter(p => p.text !== pageProcessingText)
    : message.parts;

  return (
    <div className={`flex ${containerClasses} mb-4`}>
        {!isUser && (
            <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary flex items-center justify-center mr-3 mt-1">
                <NovaIcon className="w-7 h-7 text-primary-text" />
            </div>
        )}
      <div className={`max-w-2xl p-4 shadow-sm font-sans ${bubbleClasses}`}>
        {showThinkingIndicator ? (
            message.provider === 'deep_thought' ? <MultiAIThinkingIndicator /> : <ThinkingIndicator />
        ) : pageProcessingText ? (
            <>
              <PageProcessingIndicator text={pageProcessingText} />
              {message.finalAnswers 
                  ? <FinalAnswerContent finalAnswers={message.finalAnswers} /> 
                  : message.solution 
                      ? <SolutionContent solution={message.solution} isStreaming={!!message.isStreaming} />
                      : null
              }
            </>
        ) : message.finalAnswers ? (
            <FinalAnswerContent finalAnswers={message.finalAnswers} />
        ) : message.solution ? (
            <SolutionContent solution={message.solution} isStreaming={!!message.isStreaming} />
        ) : (
            contentParts.map((part, index) => (
                <ChatMessageContent key={index} part={part} isStreaming={message.isStreaming} />
            ))
        )}
      </div>
    </div>
  );
};

export default React.memo(ChatMessageComponent);