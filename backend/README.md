# CPU Scheduling Simulator — Backend

Educational DSA project: a FastAPI backend that simulates CPU scheduling algorithms
implemented from scratch with custom data structures (FIFO queue, circular queue,
min-heap). No database, no auth, no external scheduling libraries.

## Tech Stack

- Python 3.13, managed with `uv`
- FastAPI + Uvicorn
- Pydantic v2 / pydantic-settings
- pytest + HTTPX for tests, Ruff for lint/format

## Setup

```bash
uv sync
uv run uvicorn app.main:app --reload
```

- Swagger UI: http://127.0.0.1:8000/docs
- Health check: http://127.0.0.1:8000/api/health

Copy `.env.example` to `.env` to override settings (app name, CORS origins).

## Commands

```bash
uv run pytest          # run tests
uv run ruff check .    # lint
uv run ruff format .   # format
```

## API

### `GET /api/health`

Returns application status, name and version.

### `GET /api/algorithms`

Returns the available algorithms with id, name, description, required parameters.

| id | Algorithm | Notes |
| --- | --- | --- |
| `fcfs` | First Come First Serve | Non-preemptive, FIFO queue |
| `sjf` | Shortest Job First | Non-preemptive, min-heap |
| `srtf` | Shortest Remaining Time First | Preemptive, min-heap |
| `priority` | Priority Scheduling | Non-preemptive, min-heap, lower number wins, optional aging |
| `round_robin` | Round Robin | Preemptive, circular queue, requires `time_quantum` |

### `POST /api/simulate`

Request body:

```json
{
  "algorithm": "round_robin",
  "time_quantum": 2,
  "processes": [
    { "pid": "P1", "arrival_time": 0, "burst_time": 5 },
    { "pid": "P2", "arrival_time": 1, "burst_time": 3 }
  ]
}
```

Optional aging configuration (Priority Scheduling only):

```json
"aging": { "enabled": true, "threshold": 5 }
```

Response contains:

- `algorithm` — algorithm metadata
- `gantt` — merged execution segments `{pid, start, end, duration}` (`pid` is `IDLE` for idle periods)
- `processes` — per-process metrics (start, completion, turnaround, waiting, response)
- `averages` — average TAT/WT/RT and CPU utilization
- `total_idle_time`
- `events` — chronological DSA event log (queue/heap operations, execution, preemption, context switches)
- `summary` — process count, total burst, total time, idle time, context switches

Errors:

- `422` — schema validation (empty processes, duplicate PIDs, negative times, non-positive quantum)
- `400` — business rules (`unknown_algorithm`, `missing_priority`, `missing_time_quantum`, `invalid_time_quantum`)
  with body `{"detail": "...", "code": "..."}`

## Tie-Breaking Rules

- FCFS: arrival time, then original input order
- SJF: burst time, arrival time, input order
- SRTF: remaining time, arrival time, input order; current process keeps running when all keys are equal
- Priority: effective priority (lower = higher priority), arrival time, input order
- Round Robin: newly arrived processes are admitted before the unfinished process is re-queued at a quantum boundary

## Aging (Priority Scheduling, optional)

Effective priority is recalculated each scheduling decision as:

```text
effective_priority = priority - floor((now - arrival_time) / aging_threshold)
```

Because keys change over time, the min-heap is rebuilt (O(n) via `heapify_down`) at each
decision point when aging is enabled. Default: disabled.

## Metrics

For every process:

- Completion Time (CT) — time the process finishes
- Turnaround Time (TAT) = CT - Arrival Time
- Waiting Time (WT) = TAT - Burst Time
- Response Time (RT) = First CPU Start Time - Arrival Time

Zero-burst processes complete instantly at their arrival time with TAT = WT = RT = 0.

CPU Utilization = (total time - idle time) / total time, where total time is the end of
the last Gantt segment. Idle time is the sum of `IDLE` segments.

## Data Structures (`app/structures/`)

| Structure | File | Operations | Complexity |
| --- | --- | --- | --- |
| FIFO Queue | `fifo_queue.py` | `enqueue`, `dequeue`, `peek`, `is_empty`, `size` | enqueue O(1), dequeue O(1) amortized, peek O(1) |
| Circular Queue | `circular_queue.py` | `enqueue`, `dequeue`, `peek`, `is_empty`, `is_full`, `size` | O(1) for all operations, fixed capacity |
| Min-Heap | `min_heap.py` | `insert`, `extract_min`, `peek_min`, `heapify_up`, `heapify_down`, `build`, `is_empty`, `size` | insert O(log n), extract O(log n), peek O(1), build O(n) |

## Algorithm Complexity

Let `n` = number of processes, `T` = total simulated time.

| Algorithm | Preprocessing | Operations | Overall time | Auxiliary space |
| --- | --- | --- | --- | --- |
| FCFS | Sort O(n log n) | n FIFO enqueue/dequeue O(n) | O(n log n) | O(n) |
| SJF | Sort O(n log n) | n heap insert/extract O(n log n) | O(n log n) | O(n) |
| SRTF | Sort O(n log n) | Up to O(n) arrivals + completions + preemptions, each heap op O(log n) | O(n log n) | O(n) |
| Priority | Sort O(n log n) | n heap insert/extract O(n log n); with aging heap rebuild O(n) per decision → O(n²) | O(n log n) without aging; O(n²) with aging | O(n) |
| Round Robin | Sort O(n log n) | Each quantum slice does O(1) queue ops; slices ≤ n + T / quantum, at worst T slices | O(n log n + T) | O(n) |

Notes:

- Custom structure operations: FIFO/circular queue O(1); min-heap O(log n) insert/extract, O(1) peek, O(n) build.
- Total algorithm complexity includes sorting/preprocessing and scheduling-loop overhead.
- Time is simulated with integer ticks and event jumps (no per-tick loops), so complexity depends on events, not on `T`, except for the worst-case slice bound in Round Robin.

## Project Structure

```text
backend/
├── app/
│   ├── main.py              # FastAPI app factory, CORS, error handler
│   ├── config.py            # Pydantic settings
│   ├── api/routes/          # health + simulate, algorithms
│   ├── schemas/             # Pydantic request/response models
│   ├── algorithms/          # base + fcfs, sjf, srtf, priority, round_robin
│   ├── structures/          # fifo_queue, circular_queue, min_heap
│   ├── services/            # simulation_service (dispatch + assembly)
│   └── utils/               # metrics, event_logger
└── tests/                   # structure, algorithm, metrics, API tests
```

Scheduling algorithms are independent of FastAPI and can be imported/tested directly.
