# Project Architecture: LILA BLACK Visualizer

## 1. Tech Stack & Rationale
- **Next.js 15 (App Router):** Chosen for its robust routing, built-in API routes (for AI), and seamless deployment on Vercel.
- **TypeScript:** Essential for managing complex telemetry data shapes and ensuring type safety across the parser and renderer.
- **React 19:** Leverages modern hooks (useRef, useMemo) to handle high-frequency playback updates without dropping frames.
- **Vanilla CSS Modules:** Provides scoped, premium styling without the overhead of heavy CSS frameworks, ensuring maximum performance.
- **hyparquet:** A lightning-fast, zero-dependency Parquet reader for the browser, enabling serverless data ingestion.
- **Vercel AI SDK:** Standardizes multi-model support (Gemini, Groq) with streaming capabilities.

## 2. Data Flow
1. **Source:** Raw `.parquet` match files are stored in `public/data/matches/`.
2. **Ingestion:** When a match is selected, `src/lib/importer.ts` uses `hyparquet` to stream and parse row groups directly in the browser.
3. **Transformation:** Coordinates are normalized from game-space to screen-space using constants in `src/lib/coordinates.ts`.
4. **Rendering:**
   - **Static:** `MapCanvas.tsx` draws heatmaps and kill clusters.
   - **Dynamic:** A `requestAnimationFrame` loop (managed via Ref) reads the `currentTime` from the `Timeline.tsx` and draws path line-segments on the canvas.

## 3. Technical Trade-offs
- **Client-Side Parsing:** We chose to parse Parquet in the browser rather than a backend database. **Trade-off:** Longer initial load for large files, but zero latency during playback and 100% privacy (data never leaves the client).
- **Canvas vs SVG:** Used HTML5 Canvas for all plotting. **Trade-off:** Harder to style with CSS, but supports thousands of data points smoothly where SVG would stutter.
- **Ref-Based Animation:** Playback state is managed via `useRef` rather than `useState`. **Trade-off:** React doesn't "know" about the frame updates, but it prevents 60+ re-renders per second which previously crashed the browser.

## 4. Future Improvements
Currently, I have integrated the **AI Insights (Beta)**, but to make it very production-level, it will take more time. Future enhancements would include:
- **Vector Embeddings (RAG):** Instead of sending raw text context, use a vector DB to let the AI "query" the telemetry.
- **Web Workers:** Move the Parquet parsing and heatmap generation to background threads to keep the UI perfectly responsive.
- **Persistent Storage:** Replace local file-system imports with a cloud-based blob storage (S3/GCS) integration.
