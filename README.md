# CPU Scheduling Simulator

An interactive, viva-ready CPU Scheduling & Data Structures learning application. A **FastAPI + Python 3.13** backend implements all five scheduling algorithms and custom data structures from scratch (`FifoQueue`, `CircularQueue`, `MinHeap`) and emits a deterministic, chronological event stream. A **React + TypeScript + Vite** frontend replays that exact event stream to drive a synchronized Gantt chart, live data-structure visualizations, event log, algorithm guide, and performance dashboard.

## Repository Structure

```text
cpu_scheduling_simulator/
├── backend/    # FastAPI, Pydantic v2, custom DSA structures, 5 algorithms, pytest suite
└── frontend/   # React 19, TypeScript, Vite, Tailwind v4, interactive DSA visualizers
```

## Supported Algorithms & Data Structures

| Algorithm | Type | Data Structure | Key / Policy |
| --- | --- | --- | --- |
| FCFS | Non-preemptive | FIFO Queue | Arrival order, input order |
| SJF | Non-preemptive | Binary Min-Heap | `(burst_time, arrival_time, input_index)` |
| SRTF | Preemptive | Binary Min-Heap | `(remaining_time, arrival_time, input_index)` |
| Priority | Non-preemptive (optional aging) | Binary Min-Heap | `(effective_priority, arrival_time, input_index)` — lower value wins |
| Round Robin | Preemptive | Fixed-capacity Circular Queue | Configurable `time_quantum > 0`, modulo `front`/`rear` pointers |

See [backend/README.md](backend/README.md) for full API details, tie-breaking rules, aging formula, and complexity analysis (separating core computation from `EventLogger` sorting overhead).

## Local Development

### 1. Backend (`backend/`)

```bash
cd backend
uv sync
uv run uvicorn app.main:app --reload
```

- Health check: `http://127.0.0.1:8000/api/health`
- Swagger docs: `http://127.0.0.1:8000/docs`

Copy `backend/.env.example` to `backend/.env` if you need to customize `APP_CORS_ORIGINS` (JSON array).

### 2. Frontend (`frontend/`)

```bash
cd frontend
npm install
# Optional: override the default local API URL in .env
# VITE_API_BASE_URL=http://127.0.0.1:8000/api
npm run dev
```

Open `http://localhost:5173`.

## Backend Connection

- **Live API Mode (`VITE_API_BASE_URL` is set, or the local default is used):**
  - Verifies `/api/health`, loads `/api/algorithms`, and executes all runs & comparisons via `POST /api/simulate`.
  - Process addition, inline editing (PID, arrival, burst, priority), and deletion are enabled.
  - If the backend is unreachable, the app displays an explicit offline banner with a **Retry** button and **never** silently substitutes static demo results.
- **Local development:**
  - Clearly labeled with a **Demo Mode · Static sample** badge.
  - Displays bundled sample payloads generated directly from the real Python backend (`frontend/src/lib/demo-data.json`) with workload editing locked.

## Vercel + Deployed Backend Setup

1. Deploy `backend/` and note its public HTTPS URL (e.g., `https://api.example.com`).
2. On the backend host, set `APP_CORS_ORIGINS` to a JSON array including your Vercel frontend URL:
   ```env
   APP_CORS_ORIGINS=["https://your-app.vercel.app","http://localhost:5173"]
   ```
3. In Vercel Project Settings → Environment Variables, add:
   ```env
    VITE_API_BASE_URL=https://api.example.com/api
   ```
   *(No trailing slash.)*
4. Redeploy the Vercel frontend so Vite embeds `VITE_API_BASE_URL` at build time.

## Interactive Features

- **Synchronized Playback:** One playback cursor (`eventIndex`) drives the Gantt chart (with ghost full-timeline outlines + playhead), active data-structure visualization, execution event log, simulation clock, and running CPU indicator.
- **Live DSA Visualizations:**
  - **FCFS:** FIFO queue lane with `FRONT` / `REAR` pointers, enqueue/dequeue highlights, and size.
  - **Round Robin:** Fixed-capacity SVG circular ring with modular `F`/`R` pointers, remaining burst times, center CPU hub, quantum-expiry re-queue callout, and synchronized backing array.
  - **SJF / SRTF / Priority:** Synchronized SVG binary heap tree + backing array with hover index linkage (`parent = ⌊(i-1)/2⌋`, `left = 2i+1`, `right = 2i+2`), compare/winner/swap/insert/extract highlights, SRTF preemption banner, and Priority aging Floyd rebuild card.
- **Execution Event Log:** Sequence numbers (`#0..E-1`), `event.type` badges, category filters, click-to-seek synchronization (even while filtered), auto-scroll, and active structured `details` inspection.
- **Algorithm Guide:** Collapsible panel documenting working principle, DSA rationale, tie-breaking rules, pros/cons, and core vs. event-logging complexity.
- **Performance Dashboard:** Avg TAT/WT/RT, CPU utilization, throughput, idle time, context switches, charts with consistent PID colors, 5-algorithm comparison table, and CSV/JSON export.

## Verification Commands

```bash
# Backend tests
cd backend && uv run pytest

# Frontend DSA replay & learning unit tests (Node 24 native test runner)
cd frontend && npm test

# Frontend lint & production build
cd frontend && npm run lint && npm run build
```
