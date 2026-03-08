# LILA BLACK - Player Behavior Visualization Tool

## Overview

The LILA BLACK Player Behavior Visualizer is a deeply interactive, web-based tool designed specifically for Level Designers and Game Analysts. Its primary purpose is to ingest massive amounts of raw telemetry data (player movement, combat events, looting, and survival metrics) and transform it into actionable, spatial insights reconstructed directly over the game's high-definition minimaps.

This project processes **5 days of production background data** (Feb 10 - Feb 14, 2026), consisting of over **1,200 parquet files** representing **~89,000 unique events** across **796 distinct matches** played on three core maps.

---

## 1. System Architecture & Data Flow

Because parsing 1,200+ raw Parquet files (a columnar data format heavy on compression) live in a web browser would be prohibitively slow and memory-intensive, the tool relies on a **Two-Step Architecture**: Build-Time Preprocessing and Client-Side Rendering.

### Step 1: Data Preprocessing Pipeline (`scripts/preprocess.mjs`)
Raw telemetry data arrives as one `.parquet` file per player, per match. A single match with 10 humans and 40 bots results in 50 separate files.
The preprocessor, written in Node.js, uses `hyparquet` to execute the following pipeline:
1. **Ingestion**: Scans all daily folders (`February_10` through `February_14`).
2. **Decoding**: Converts binary byte strings in the parquet files back into readable string events (e.g., `b'Kill'` → `'Kill'`).
3. **Bot vs. Human Resolution**: Analyzes the `user_id`. UUIDs are flagged as Human (`b: 0`); short numeric IDs are flagged as Bots (`b: 1`).
4. **Match Assembly**: Aggregates all fragmented player files that share the exact same `match_id` into a cohesive, chronological match timeline.
5. **Output Generation**:
    *   **Manifest (`matches.json`)**: A lightweight master lookup index containing metadata for all 796 matches (map used, player counts, duration, total kills/loots).
    *   **Match Payloads (`match_{id}.json`)**: 796 extremely optimized, individual JSON files containing the chronologically sorted event stream for just that match.

### Step 2: Next.js Client Application
The web app is a 100% client-side React application built on the Next.js App Router paradigm.
Because of the heavy preprocessing done in Step 1, the Next.js app requires **zero backend servers or databases**. All visual data is fetched statically from the `public/data/` directory at runtime.

### Step 3: Local Drag-And-Drop Extensibility
To allow designers to test new data instantly without running the Node.js preprocessor, the visualizer features a built-in Client-Side WebAssembly importer.
Designers can drop `.parquet` files directly into the browser. The frontend uses `hyparquet` to parse the data locally within the browser, append it to the active memory manifest, and instantly render the telemetry map without any server round-trips.

---

## 2. Core Technical Components

### A. Coordinate Mapping System (`src/lib/coordinates.ts`)
The game engine logs events in 3D World Coordinates (X, Y, Z). To plot these onto a flat 2D minimap image (1024x1024 pixels), the system must translate world space into pixel space.
1. Elevation (`y`) is discarded.
2. The remaining `(x, z)` coordinates are normalized into UV coordinates using map-specific constants (Scale, Origin X, Origin Z).
3. The formula applied for every single plotted point is:
   `u = (x - origin_x) / scale`
   `v = (z - origin_z) / scale`
   `pixel_x = u * 1024`
   `pixel_y = (1 - v) * 1024` (Y is flipped natively for canvas rendering)

### B. MapCanvas Renderer (`src/components/MapCanvas.tsx`)
This is the heart of the visualization engine. Standard React DOM elements (like `<div>` or `<svg>`) cannot handle rendering 5,000+ movement nodes per second without severe frame drops. Therefore, the map utilizes the **HTML5 `<canvas>` API**.
*   **Layer 1: Minimap Background.** Draws the base map image (Ambrose Valley, Grand Rift, or Lockdown) scaled to the viewport.
*   **Layer 2: Player Paths.** Connects chronological `Position` and `BotPosition` events using `<canvas>` path drawing. Humans stroke as translucent Cyan; Bots stroke as translucent Orange.
*   **Layer 3: Discrete Events.** Plots specific icons over the paths for `Kill`, `Death`, `Loot`, and `Storm Death`.
*   **Pan & Zoom Engine**: Implements a custom mathematical matrix for `wheel` and `mousemove` events, allowing the designer to freely zoom into specific buildings or choke points.

### C. Timeline Scrubber (`src/components/Timeline.tsx`)
This component translates absolute Unix Ticks (timings recorded by the server) into a normalized 0% - 100% progress bar.
It hooks into the browser's native `requestAnimationFrame` loop to guarantee buttery-smooth 60fps playback when the designer hits the "Play" button. The engine supports variable speed playback (1x, 2x, 5x, 10x, 25x).

### C. Algorithmic Heatmaps (`src/lib/simpleheat` integration)
Beyond tracking individual players, designers need to see macro-trends. The heatmap engine uses radial gradients to calculate density:
*   **Kill/Death Zones**: Plots high-intensity, low-radius heat dots where combat is terminating. Reveals unbalanced choke points or unfair spawns.
*   **Traffic Traversal**: Plots high-radius, low-intensity heat dots wherever `Position` events occur. Reveals the most heavily trodden paths and ignored zones on the map.

### D. Multi-Model AI Assistant (`src/components/AIPanel.tsx`)
The tool integrates a powerful AI chat system via the Vercel AI SDK.
*   **Provider Agnostic**: Supports OpenAI, Anthropic Claude, Google Gemini, and Groq natively via user-provided API keys (stored safely in local `localStorage`).
*   **Context Aware**: The React UI automatically constructs a hidden system prompt injecting the statistical metadata of the currently viewed match. Designers can ask the AI about the specific map, timeline, and kill statistics they are actively looking at on screen.

---

## 3. Data Schema & Event Dictionary

Understanding the underlying data is crucial to interpreting the visualization.

The preprocessor outputs this specific structure for every event array node:
```typescript
{
  u: string;   // user_id (UUID for human, Numeric for Bot)
  x: number;   // World X mapping coordinate
  z: number;   // World Z mapping coordinate
  t: number;   // In-Match timestamp (milliseconds elapsed)
  e: string;   // Event Type Definition
  b: number;   // Boolean flag (1 = Bot, 0 = Human)
}
```

### Supported Event Types (`e` property)
1. **Movement Core**
   *   `Position`: Human player sampled X/Z location. (Generated frequently)
   *   `BotPosition`: AI player sampled X/Z location. (Generated frequently)
2. **Combat Dynamics**
   *   `Kill`: Human eliminated a Human.
   *   `Killed`: Human was eliminated by a Human.
   *   `BotKill`: Human eliminated an AI.
   *   `BotKilled`: Human was eliminated by an AI.
3. **Environment Interactions**
   *   `Loot`: Player interacted with an item spawner/drop.
   *   `KilledByStorm`: Player failed to extract and died to the closing zone wall.

---

## 4. User Interface Architecture

The app uses an advanced front-end stack (CSS Modules, Flexbox/Grid layouts, and CSS Variables) to achieve a highly modern, "glass-morphism" dark theme.

*   **Left Sidebar**: The control panel. It parses `matches.json` and allows filtering the 796 matches by physical map, specific calendar day, or manual match ID search. Clicking a match dynamically updates the main view.
*   **Center Stage**: The `MapCanvas` filling the viewport.
*   **Bottom Anchor**: The Timeline scrubber hovering over the bottom of the map via absolute positioning.
*   **Right Panel (Legend)**: The interactive key. Clicking items in the legend acts as a filter on the canvas. Unchecking "Bots" will instantly erase the orange AI paths and AI combat events, leaving only human data.

---

## 5. Development & Deployment

### Tech Stack
*   **Framework**: Next.js 14+ (App Router constraint)
*   **Language**: TypeScript (Strict mode enabled)
*   **Styling**: Vanilla CSS Modules (Zero Tailwind, by specific architectural requirement)
*   **Data Processing**: Node.js, `hyparquet`
*   **Canvas Visualization**: HTML5 Native Canvas, `simpleheat`

### Local Execution & Setup
Please see `LOCAL_SETUP.md` for detailed instructions on running this locally.

### Production Deployment
The application builds to a highly optimized React bundle and serverless API route. Please see `VERCEL_DEPLOYMENT.md` for instructions on deploying this to the web.
