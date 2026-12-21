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
- `events` — chronologically ordered DSA event log. Each event has `sequence`, `category`,
  `type`, `time`, `pid`, `description`, and structured `details`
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

Because keys change over time, the min-heap is rebuilt using Floyd `build` (O(n)) at each
decision point when aging is enabled and more than one process is waiting. Each rebuild logs
a `heap_reorder` event followed by the rebuild's heapify events. Default: disabled. A
non-positive threshold is rejected by request validation and by the algorithm itself.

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

All three structures are custom implementations; Python's `deque`, `queue.Queue`, and
`heapq` are not used for scheduling.

### FIFO Queue (`fifo_queue.py`)

- **Purpose:** stores ready processes in arrival order for FCFS.
- **Implementation:** list plus a moving `head` index; periodically compacts the stale prefix.
- **Why appropriate:** FCFS must execute processes in exactly the order they arrive. A FIFO
  queue gives that order directly without re-sorting.
- **Operations:** `enqueue` O(1) amortized, `dequeue` O(1) amortized (compaction cost is
  charged to the dequeues that created the stale prefix), `peek` O(1), `is_empty`/`size` O(1).
- **Space:** O(k) for `k` live elements (the stale prefix is bounded by compaction rules).

### Circular Queue (`circular_queue.py`)

- **Purpose:** ready queue for Round Robin.
- **Implementation:** fixed-capacity array with `front`/`rear` indices and modular arithmetic.
- **Why appropriate:** Round Robin repeatedly removes the front process and appends unfinished
  processes at the rear. Circular indexing provides O(1) operations in both directions with a
  bounded capacity of `a` active processes (a process can be queued, running, or not yet
  arrived, never duplicated).
- **Operations:** `enqueue`, `dequeue`, `peek`, `is_empty`, `is_full`, `size` are all O(1).
- **Space:** O(a) fixed capacity.

### Min-Heap (`min_heap.py`)

- **Purpose:** repeatedly selects the minimum-key ready process for SJF, SRTF, and Priority.
- **Implementation:** binary min-heap in a list, optional key function, sift-up/down, Floyd
  `build`, and an optional structured event callback.
- **Why appropriate:** all three algorithms need repeated "minimum among ready processes".
  A heap gives O(1) peek and O(log k) insert/extract instead of O(k) rescans; it also supports
  O(k) rebuild when Priority aging changes keys.
- **Operations:** `insert` O(log k), `extract_min` O(log k), `peek_min` O(1), `build` O(k),
  `is_empty`/`size` O(1), where `k` is the current heap size.
- **Space:** O(k).
- **Instrumentation:** sift steps emit structured events (`heap_insert`, `heap_extract`,
  `heap_compare`, `heap_swap`, `heapify_up_start/complete`, `heapify_down_start/complete`,
  `heap_build_start/complete`). Logging adds O(1) work and O(log k) events per heap operation;
  comparisons and tie-breaking are unchanged. With no callback supplied, no event work is done.

### Event Log and Playback Contract (`utils/event_logger.py`)

Each event contains:

| Field | Meaning |
| --- | --- |
| `sequence` | Contiguous index (`0..E-1`) assigned after chronological sorting |
| `category` | `data_structure`, `scheduling`, `execution`, `preemption`, or `system` |
| `type` | Specific operation, e.g. `heap_compare`, `process_select` |
| `time` | Simulation timestamp |
| `pid` | Related process ID, or `null` for system-wide events |
| `description` | Human-readable explanation |
| `details` | Structured payload (indices, keys, sizes, reasons, rebuild order) |

- Events are sorted by `(time, original log order)`, so equal-time events keep deterministic
  insertion order and `sequence` is stable for identical inputs.
- `process_arrival` is timestamped at the real arrival time even when admission happens later;
  its details include `admitted_at`.
- `process_select` explains each scheduling decision (key, effective priority, queue size,
  reason).
- `process_preempt` includes both compared keys and remaining times.
- Queue replay: process `queue_enqueue` / `queue_dequeue` events using `pid` and `queue_size`.
- Heap replay: process `heap_insert` / `heap_extract` events using `pid`, `heap_size`,
  `size_before`, `last_pid`, and `last_key`; internal operations are visible through
  `heap_compare` and `heap_swap`.
- Aging replay: each `heap_reorder` event contains the `items` order and `aged_keys` used to
  rebuild the heap.
- The backend returns the complete deterministic stream; playback controls (start, pause,
  step, reset) remain frontend concerns.

## Time and Space Complexity

### Variables and assumptions

- `n` = number of input processes.
- `a` = number of active processes (`burst_time > 0`), so `a <= n`.
- `B` = total CPU work = sum of `burst_time` over active processes (zero-burst contributes 0).
- `q` = Round Robin time quantum (`q > 0`).
- `S` = total Round Robin slices = sum over active processes of `ceil(burst_i / q)`.
  Therefore `S <= a + B / q <= n + B / q`.
- `E` = number of emitted events.
- Time is simulated in integer ticks using event jumps (no per-tick loops).
- Key comparison, arithmetic, and Python list append are O(1) (append amortized).
- All processes are known at input time; single CPU; context-switch and preemption costs are
  not modeled in timing metrics.

### Algorithms

| Algorithm | Structure | Why | Core computation | Events `E` | End-to-end incl. event sort |
| --- | --- | --- | --- | --- | --- |
| FCFS | FIFO queue | preserves arrival order | sort O(n log n), queue ops O(n) | O(n) | O(n log n) |
| SJF (non-preemptive) | Min-heap keyed by `(burst, arrival, input)` | repeatedly picks shortest ready job | sort O(n log n), `a` insert/extract O(a log a) | O(a log a) worst case | O(n log n + E log E) = O(n log² n) worst case |
| SRTF | Min-heap keyed by `(remaining, arrival, input)` | repeatedly picks smallest remaining time; reinserts preempted job | sort O(n log n), O(a) heap operations (each arrival causes at most one preemption), O(a log a) | O(a log a) worst case | O(n log n + E log E) = O(n log² n) worst case |
| Priority (no aging) | Min-heap keyed by `(priority, arrival, input)` | repeatedly picks highest priority | sort O(n log n), `a` insert/extract O(a log a) | O(a log a) worst case | O(n log² n) worst case |
| Priority (aging) | Min-heap rebuilt at decisions | effective priority changes with wait time, invalidating old key order | sort O(n log n), `a` decisions × O(a) rebuild = O(a²) | O(a²) | O(n² log n) worst case (dominated by sorting `E = O(a²)` events) |
| Round Robin | Circular queue | time-sharing; O(1) rotation of ready processes | sort O(n log n), `S` slices with O(1) queue work = O(n log n + S) | O(n + S) | O(S log S + n log n) = O((n + S) log(n + S)) |

Notes:

- `S`, not total simulated time `T`, bounds Round Robin work. A large quantum
  (`q >= max burst`) gives `S = a`; a small quantum (`q = 1`) gives `S = B`.
- `EventLogger.events()` performs a stable sort of `E` events: O(E log E) time and O(E) space.
  This is included in the end-to-end column; core scheduling computation excludes it.
- Min-heap operations emit O(log k) events each, so detailed logging increases event storage but
  does not change the underlying scheduling comparisons.
- SRTF produces at most O(a) preemptions because each arrival event can trigger at most one
  preemption decision.

### Auxiliary space

| Component | Working space | With stored event log |
| --- | --- | --- |
| FCFS | O(n) | O(n) |
| SJF | O(n) | O(n log n) worst case |
| SRTF | O(n) | O(n log n) worst case |
| Priority (no aging) | O(n) | O(n log n) worst case |
| Priority (aging) | O(n) | O(n²) worst case |
| Round Robin | O(n) | O(n + S) |

Working space includes process objects, ready structure, and Gantt segments. Event-storage
space reflects the returned `events` list with detailed heap instrumentation.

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
