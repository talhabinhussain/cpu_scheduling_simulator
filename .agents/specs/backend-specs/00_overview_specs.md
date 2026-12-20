# Backend Specification — CPU Scheduling Simulator

## 1. Project Overview

Build the backend for a CPU Scheduling Simulator using Python and FastAPI.

The backend will implement CPU scheduling algorithms from scratch using explicit data structures. It will receive process information from the frontend, execute the selected scheduling algorithm, calculate performance metrics, and return the execution timeline and DSA event logs.

The application is an educational DSA project, not a production operating-system scheduler.

### Main Objectives

- Demonstrate practical implementation of DSA concepts.
- Implement scheduling algorithms without relying on external scheduling libraries.
- Provide REST APIs for the React frontend.
- Generate Gantt chart execution data.
- Track scheduling events and performance metrics.
- Handle edge cases and deterministic tie-breaking.
- Keep the architecture modular and easy to understand during viva.

## 2. Technology Stack

Use the following technologies:

| Technology  | Purpose                                   |
| ----------- | ----------------------------------------- |
| Python 3.13 | Main programming language                 |
| uv          | Python package and environment management |
| FastAPI     | REST API framework                        |
| Pydantic v2 | Request and response validation           |
| Uvicorn     | ASGI development server                   |
| pytest      | Automated testing                         |
| HTTPX       | API testing                               |
| Ruff        | Formatting and linting                    |

Do not introduce unnecessary dependencies.

Avoid databases, authentication, SQLAlchemy, Redis, Docker and external scheduling libraries.

## 3. Backend Architecture

Use a modular, layered architecture.

The application should have the following layers:

1. API Layer: Receives HTTP requests and returns responses.
2. Schema Layer: Validates incoming requests and outgoing responses.
3. Service Layer: Coordinates simulation execution.
4. Algorithm Layer: Contains individual scheduling algorithms.
5. Data Structure Layer: Contains custom DSA implementations.
6. Utility Layer: Contains shared metric calculations and event logging.

Keep scheduling algorithms independent of FastAPI so they can be tested directly using Python.

## 4. Project Directory Structure

Create the following structure:

```text
backend/
├── pyproject.toml
├── uv.lock
├── .python-version
├── .env.example
├── .gitignore
├── README.md
│
├── app/
│   ├── __init__.py
│   ├── main.py
│   ├── config.py
│   │
│   ├── api/
│   │   ├── __init__.py
│   │   └── routes/
│   │       ├── __init__.py
│   │       ├── simulation.py
│   │       └── algorithms.py
│   │
│   ├── schemas/
│   │   ├── __init__.py
│   │   ├── process.py
│   │   ├── simulation.py
│   │   └── results.py
│   │
│   ├── algorithms/
│   │   ├── __init__.py
│   │   ├── base.py
│   │   ├── fcfs.py
│   │   ├── sjf.py
│   │   ├── srtf.py
│   │   ├── priority.py
│   │   └── round_robin.py
│   │
│   ├── structures/
│   │   ├── __init__.py
│   │   ├── fifo_queue.py
│   │   ├── circular_queue.py
│   │   └── min_heap.py
│   │
│   ├── services/
│   │   ├── __init__.py
│   │   └── simulation_service.py
│   │
│   └── utils/
│       ├── __init__.py
│       ├── metrics.py
│       └── event_logger.py
│
└── tests/
    ├── test_structures.py
    ├── test_fcfs.py
    ├── test_sjf.py
    ├── test_srtf.py
    ├── test_priority.py
    ├── test_round_robin.py
    ├── test_metrics.py
    └── test_api.py
```

## 5. API Endpoints

Implement three initial endpoints.

### 5.1 GET /api/health

Purpose: Check whether the backend is running.

Return:

- Application status.
- Application name.

### 5.2 GET /api/algorithms

Purpose: Return available scheduling algorithms.

Include:

- FCFS
- SJF Non-preemptive
- SRTF
- Priority Non-preemptive
- Round Robin

Return each algorithm's ID, name, description and required parameters.

### 5.3 POST /api/simulate

Purpose: Execute the selected scheduling algorithm.

Request should contain:

- Algorithm identifier.
- List of processes.
- Time quantum for Round Robin.
- Priority values when Priority Scheduling is selected.
- Optional aging configuration if supported.

Example request:

```json
{
  "algorithm": "round_robin",
  "time_quantum": 2,
  "processes": [
    {
      "pid": "P1",
      "arrival_time": 0,
      "burst_time": 5
    },
    {
      "pid": "P2",
      "arrival_time": 1,
      "burst_time": 3
    }
  ]
}
```

The endpoint should return:

- Algorithm information.
- Gantt chart segments.
- Process performance metrics.
- Average performance metrics.
- Total CPU idle time.
- Execution event logs.
- Simulation summary.

Do not create separate API endpoints for individual algorithms.

## 6. Scheduling Algorithm Requirements

Implement every algorithm independently.

### 6.1 FCFS — First Come First Serve

- Non-preemptive scheduling.
- Use a custom FIFO queue.
- Execute processes in arrival order.
- Use input order as a deterministic tie-breaker for equal arrival times.
- Handle CPU idle periods.

### 6.2 SJF — Shortest Job First

- Non-preemptive scheduling.
- Use a custom min-heap.
- Select the available process with the shortest burst time.
- Tie-breaking: arrival time, then original input order.
- Handle CPU idle periods.

### 6.3 SRTF — Shortest Remaining Time First

- Preemptive version of SJF.
- Use a custom min-heap.
- Schedule the process with the smallest remaining burst time.
- Reconsider scheduling when new processes arrive.
- Record every preemption.
- Tie-breaking: remaining time, arrival time, then input order.
- Keep the current process running when all comparison keys are equal.

### 6.4 Priority Scheduling

- Implement non-preemptive Priority Scheduling initially.
- Use a custom min-heap.
- Lower numerical priority means higher scheduling priority.
- Tie-breaking: priority, arrival time, then input order.
- Support optional priority aging as a separate configurable enhancement.
- Document the aging formula and ensure it does not cause inconsistent heap ordering.

### 6.5 Round Robin

- Preemptive time-sharing algorithm.
- Use a custom circular queue.
- Require a positive time quantum.
- Execute each process for at most one time quantum.
- Requeue unfinished processes.
- Record context switches and queue operations.
- Define deterministic ordering when new processes arrive at a quantum boundary: admit newly arrived processes before re-queuing the unfinished process.

## 7. Custom Data Structures

Implement these data structures manually.

Do not use Python's built-in deque, queue.Queue or heapq as replacements for the required implementations.

### 7.1 FIFO Queue

File: `structures/fifo_queue.py`

Implement:

- enqueue()
- dequeue()
- peek()
- is_empty()
- size()

Use it in FCFS.

Expected complexity:

- Enqueue: O(1)
- Dequeue: O(1)
- Peek: O(1)

### 7.2 Circular Queue

File: `structures/circular_queue.py`

Implement:

- enqueue()
- dequeue()
- peek()
- is_empty()
- is_full()
- size()

Use front and rear pointers with circular indexing.

Use it in Round Robin.

Expected complexity:

- Enqueue: O(1)
- Dequeue: O(1)
- Peek: O(1)

### 7.3 Min-Heap

File: `structures/min_heap.py`

Implement:

- insert()
- extract_min()
- peek_min()
- heapify_up()
- heapify_down()
- is_empty()
- size()

Use it in SJF, SRTF and Priority Scheduling.

Expected complexity:

- Insert: O(log n)
- Extract minimum: O(log n)
- Peek minimum: O(1)
- Heap construction: O(n)

All structures must be independently testable.

## 8. Performance Metrics

For every process, calculate:

1. Completion Time (CT): Time when the process finishes.
2. Turnaround Time (TAT): CT - Arrival Time.
3. Waiting Time (WT): TAT - Burst Time.
4. Response Time (RT): First CPU Start Time - Arrival Time.

Also calculate:

- Average Turnaround Time.
- Average Waiting Time.
- Average Response Time.
- CPU Utilization.
- Total CPU idle time.

Use a shared metrics utility instead of duplicating calculations across algorithms.

For zero-burst processes, completion time equals arrival time, and waiting, turnaround and response times are zero.

## 9. Gantt Chart Execution Data

The backend must return a chronological list of execution segments.

Each segment should contain:

- Process ID or IDLE.
- Start time.
- End time.
- Duration.

Example:

```json
[
  { "pid": "P1", "start": 0, "end": 2 },
  { "pid": "P2", "start": 2, "end": 4 },
  { "pid": "P1", "start": 4, "end": 7 }
]
```

Merge consecutive segments belonging to the same process when no other execution occurs between them.

The frontend will use this timeline for Gantt chart rendering and playback.

## 10. DSA Event Logging

Create a centralized event logging utility.

Record meaningful internal operations:

- Process arrival.
- Queue enqueue.
- Queue dequeue.
- Heap insertion.
- Heap extraction.
- Heap reordering where useful.
- Process execution.
- Process completion.
- Process preemption.
- Context switch.
- CPU idle period.

Every event should contain:

- Event type.
- Simulation timestamp.
- Relevant process ID.
- Short human-readable description.
- Optional additional structured details.

Keep events chronological and deterministic.

The event log must demonstrate the actual data structures used, not fabricated descriptions.

## 11. Edge Cases and Validation

Handle the following cases:

- Empty process list: reject with validation error.
- Duplicate process IDs: reject.
- Negative arrival time: reject.
- Negative burst time: reject.
- Zero burst time: support.
- Equal arrival times: deterministic ordering.
- Equal burst times: deterministic ordering.
- Equal priorities: deterministic ordering.
- CPU idle before the first arrival.
- CPU idle between processes.
- Single process.
- All processes arriving simultaneously.
- Time quantum equal to one.
- Zero or negative time quantum: reject.
- Unknown algorithm: return appropriate error.
- Missing priority values: reject for Priority Scheduling.

Use meaningful HTTP status codes and error messages.

## 12. Testing Requirements

Use pytest.

Test each data structure independently before testing algorithms.

For every scheduling algorithm, test:

- Normal scheduling.
- Multiple processes.
- Equal arrival times.
- Equal scheduling keys.
- CPU idle periods.
- Zero-burst processes.
- Single-process execution.

Test API request validation and response structures using HTTPX and FastAPI TestClient.

Verify all calculated metrics against manually calculated expected results.

## 13. Complexity Documentation

Document time and space complexity for every algorithm.

Include:

- Sorting and preprocessing costs.
- Queue and heap operation costs.
- Overall time complexity.
- Auxiliary space complexity.

Distinguish between custom data structure operations and total algorithm complexity.

## 14. Development and Setup Requirements

Initialize the backend using uv.

Required dependencies:

```bash
uv init
uv python pin 3.13

uv add fastapi "uvicorn[standard]" pydantic

uv add --dev pytest httpx ruff
```

Run the application:

```bash
uv run uvicorn app.main:app --reload
```

Run tests:

```bash
uv run pytest
```

Run linting:

```bash
uv run ruff check .
```

Format code:

```bash
uv run ruff format .
```

Enable CORS for the local frontend development origin. Do not allow unrestricted origins in production configuration.

## 15. Implementation Phases

Implement in the following order.

### Phase 1 — Project Foundation

- Initialize Python project using uv.
- Configure Python version and dependencies.
- Create the directory structure.
- Set up FastAPI application.
- Configure CORS.
- Implement health endpoint.
- Verify Swagger documentation.

### Phase 2 — Custom Data Structures

- Implement FIFO queue.
- Implement circular queue.
- Implement min-heap.
- Add unit tests.
- Verify empty, full, and boundary conditions.

### Phase 3 — First Scheduling Algorithms

- Implement FCFS.
- Implement SJF.
- Implement shared metric calculations.
- Write algorithm tests.

### Phase 4 — Advanced Scheduling Algorithms

- Implement SRTF.
- Implement Priority Scheduling.
- Implement Round Robin.
- Test preemption, tie-breaking and idle CPU behaviour.

### Phase 5 — Simulation Integration

- Implement simulation service.
- Integrate all scheduling algorithms.
- Implement centralized event logging.
- Generate Gantt chart segments.
- Build consistent response schemas.

### Phase 6 — API Integration

- Implement GET /api/algorithms.
- Implement POST /api/simulate.
- Test all endpoints.
- Verify JSON responses and error handling.

### Phase 7 — Final Validation

- Run the full test suite.
- Verify metrics manually.
- Verify all edge cases.
- Document complexity.
- Prepare backend README with setup instructions and API examples.

## 16. Architecture Constraints

- Keep algorithms independent from API routes.
- Do not put scheduling logic inside main.py.
- Do not duplicate metric calculations.
- Do not use external scheduling libraries.
- Do not use a database.
- Do not overengineer with unnecessary design patterns.
- Use type hints and meaningful function names.
- Keep functions small and understandable.
- Make data structure implementations visible and explainable for viva.
- Use deterministic behaviour for reproducible simulations.

## 17. Definition of Done

The backend is complete when:

- All five scheduling algorithms work correctly.
- All three custom data structures are implemented and tested.
- All timing metrics are correct.
- Gantt chart data is generated correctly.
- DSA event logs are generated correctly.
- All three APIs work.
- Edge cases are handled.
- Complexity documentation is available.
- The backend can be run locally using uv.
- Automated tests pass.

**Priority:** Correctness and clear DSA demonstration are more important than unnecessary features or production-level complexity.

**Implementation instruction:** First analyze this specification and create a detailed implementation plan. Identify dependencies between phases, files to create, functions and classes to implement, testing strategy, and potential technical risks. Do not start implementation until the plan has been reviewed and approved.
