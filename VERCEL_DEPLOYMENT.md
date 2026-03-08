# Vercel Deployment Guide

The LILA BLACK Player Behavior Visualizer is built on Next.js 14+ (App Router), making it perfectly optimized for deployment on Vercel, the creators of Next.js.

Because the data has been pre-processed into static JSON files (`/public/data/matches.json`, etc.), the application will be served predominantly from Vercel's global CDN, providing lightning-fast load times for designers around the world, while the AI `/api/chat` route will run as a Serverless Function.

## Prerequisites

1.  A [Vercel](https://vercel.com/) account.
2.  A [GitHub](https://github.com/), GitLab, or Bitbucket account.
3.  The codebase pushed to a repository on your Git provider.

---

## 1. Preparing the Codebase for Production

Before deploying, ensure you have pre-processed the production telemetry data. Vercel will bundle whatever is inside the `public/` folder at build time.

1.  Place all your raw `.parquet` folders inside `player_data/`.
2.  Run the preprocessor locally:
    ```bash
    node scripts/preprocess.mjs
    ```
3.  Commit the generated `public/data/*` JSON files to your git repository.
    ```bash
    git add public/data/
    git commit -m "Update production telemetry data"
    git push origin main
    ```

_Note: Because Next.js serves the `/public/` directory statically, you do not need database connections like PostgreSQL or MongoDB. Vercel's Edge Network handles serving the JSON files._

## 2. Deploying via Vercel Dashboard

1.  Log in to [Vercel](https://vercel.com/dashboard).
2.  Click **Add New...** -> **Project**.
3.  Select your Git provider (e.g., GitHub) and locate the `lila-viz` repository. Click **Import**.
4.  Configure the Project settings:
    - **Project Name**: `lila-black-visualizer` (or your preference).
    - **Framework Preset**: Vercel will automatically detect **Next.js**. Leave this as is.
    - **Root Directory**: Leave as `./` (unless your app is nested in a monorepo).
    - **Build Command**: Vercel defaults to `npm run build` or `next build`. Leave as default.
    - **Output Directory**: Vercel defaults to `.next`. Leave as default.
5.  Click **Deploy**.

Vercel will run `npm install` and `npm run build` on their secure servers. Within a few minutes, you will receive a live, production URL for the visualizer.

## 3. Environment Variables (Optional)

Currently, the AI API Keys are required to be inputted by the user _on the client-side_ (via the Settings panel under "AI Insights") so that different game designers can bring their own keys safely.

If you instead want to globally hardcode a company API key (e.g., for OpenAI) on the backend so your designers don't have to provide one, you will need to:

1. Update `src/app/api/chat/route.ts` to use `process.env.OPENAI_API_KEY` instead of checking the Request JSON.
2. Go to your Vercel Dashboard -> Project -> Settings -> **Environment Variables**.
3. Add `OPENAI_API_KEY` and set the value.

## 4. Automatic Continuous Deployment (CI/CD)

Because you imported the project directly from Git, Vercel automatically sets up CI/CD.

Every time you commit new Pre-processed JSON data or push UI code updates to the `main` branch, Vercel will automatically trigger a new build and instantly update the live URL for all Level Designers.
