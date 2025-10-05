<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/1zs7o-WlduHy1quWbzjIzkF_nJGXby72s

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `VITE_GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

### Environment variables (VITE_GEMINI_API_KEY)

Local: copy `.env.example` to `.env.local` and fill in your `VITE_GEMINI_API_KEY`.
   ```bash
   cp .env.example .env.local
      # then edit .env.local and paste your key as VITE_GEMINI_API_KEY
   ```

Netlify (production/preview):
   - In Netlify dashboard → Site settings → Build & deploy → Environment, add `VITE_GEMINI_API_KEY` with your key. Alternatively, set it in the Netlify site UI before running your first deploy. `netlify.toml` includes a commented example showing how the variable can appear in the build environment.

GitHub Actions (if you prefer exposing to workflow):
   - Add a repository secret `VITE_GEMINI_API_KEY` (Settings → Secrets & variables → Actions → New repository secret). The workflow can read it like other secrets. Note: secrets set in GitHub Actions are available only to the workflow and are not exposed to the public.

Security note: Never commit real API keys to the repo. Use environment variables or secret storage (Netlify env, GitHub Secrets). For Vite, only variables prefixed with `VITE_` are exposed to client code.

## Deploy to Netlify

This project is built with Vite and can be deployed to Netlify as a static site.

1. In your Netlify dashboard, create a new site and connect your GitHub repository.
2. Set the build command to `npm run build` and the publish directory to `dist` (this is already configured in `netlify.toml`).
3. Add the `GEMINI_API_KEY` as an environment variable in Site settings → Build & deploy → Environment variables.
4. (Optional) Add other secrets or flags as needed in the Netlify UI — never commit secrets to the repo.

If you need client-side redirects for SPA routing, a `_redirects` file is included at `public/_redirects` which rewrites all paths to `index.html`.

## CI / Auto-deploy with GitHub Actions

This repo includes a GitHub Actions workflow at `.github/workflows/netlify-deploy.yml` which builds the app and deploys the `dist` folder to Netlify whenever you push to `main`.

Required repository secrets (set these in GitHub → Settings → Secrets → Actions):

- `NETLIFY_AUTH_TOKEN` — a personal access token from Netlify (User settings → Applications → Personal access tokens).
- `NETLIFY_SITE_ID` — the target Netlify Site ID (found in Site settings → Site information).

When those secrets are set, pushing to `main` will trigger the workflow which runs `npm install`, `npm run build`, then uses the Netlify CLI to publish `dist` to your Netlify site.

### Helpful: Creating the Netlify token and finding the Site ID

1. Sign in to Netlify and open your user menu (top right) → User settings → Applications → Personal access tokens → New access token. Create a token and copy it.
2. In the same Netlify site, go to Site settings → Site information. The Site ID is listed there — copy it.
3. In your GitHub repository, go to Settings → Secrets and variables → Actions → New repository secret. Add the two secrets:
   - `NETLIFY_AUTH_TOKEN` = (the token you created)
   - `NETLIFY_SITE_ID` = (the site id)

### Workflow status badge

Build & Deploy (main):

![Netlify Deploy Workflow](https://github.com/thelonelyone25012008/effective-meme/actions/workflows/netlify-deploy.yml/badge.svg)
