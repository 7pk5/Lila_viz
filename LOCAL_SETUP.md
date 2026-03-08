# Local Setup Guide for LILA BLACK Visualizer

This guide explains how to get the LILA BLACK Player Behavior Visualizer running locally on your computer for development, testing, or private data analysis.

## Prerequisites

Before you start, ensure you have the following installed on your machine:
1.  **Node.js**: Version 18.17 or higher (Vercel/Next.js requirement).
2.  **Git**: To clone the repository (if applicable).
3.  **npm** (comes with Node.js) or **pnpm** / **yarn**.

---

## 1. Clone & Install Dependencies

Open your terminal or command prompt:

```bash
# Navigate to your desired workspace
cd /path/to/your/workspace

# Clone the repository (replace with the actual git URL if you have one)
git clone https://github.com/your-org/lila-viz.git

# Enter the directory
cd lila-viz

# Install all required npm packages (@ai-sdk, hyparquet, next, etc.)
npm install
```

## 2. Prepare the Data (Optional)

The project likely already contains pre-processed JSON data in the `public/data/` folder. However, if you have new raw `.parquet` telemetry files directly from the game servers, you need to preprocess them:

1.  Place your raw folders (e.g., `February_15`, `February_16`) inside the `player_data/` directory at the root of the project.
2.  Run the preprocessor script:
    ```bash
    node scripts/preprocess.mjs
    ```
    *Note: This script relies on `hyparquet` to extract thousands of files and may take a minute or two depending on the data size. It creates highly optimized JSON files inside `public/data/`.*

## 3. Run the Development Server

Start the local Next.js server:

```bash
npm run dev
```

You should see output similar to this:
```
▲ Next.js 16.1.6 (Turbopack)
- Local:         http://localhost:3000

✓ Starting...
✓ Compiled successfully
```

## 4. Access the Application

1.  Open your web browser (Chrome, Edge, or Firefox).
2.  Navigate to **http://localhost:3000**.
3.  You should now see the dark-themed visualizer loaded with the Ambrose Valley map.

---

## 5. Configuring the AI Assistant

To use the AI Insight features locally:
1.  Click the **✨ AI Insights** button in the top left sidebar.
2.  Click the **⚙️ Settings** gear in the chat panel.
3.  Select your preferred provider (OpenAI, Claude, Gemini, Groq).
4.  Paste your API Key and hit **Save Settings**.
    *Note: The key is securely stored in your local browser's `localStorage`. It is never uploaded to any database.*

## 6. Drag and Drop Feature (No-Code updates)
If you do not want to run `node scripts/preprocess.mjs`, you can bypass it entirely:
1.  Open the web app at `localhost:3000`.
2.  Click **📥 Import Raw Data** in the top left.
3.  Drag and drop your raw `.parquet` file directly into the browser window.
4.  The browser will use WebAssembly to parse it instantly and add the match to your sidebar menu.
