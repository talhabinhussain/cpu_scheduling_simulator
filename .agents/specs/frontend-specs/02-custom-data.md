# Frontend Implementation Specification

## CPU Scheduling Simulator

## 1. Project Objective

Build an interactive, responsive CPU Scheduling Simulator frontend inspired by smartcpuscheduler.com.

The frontend must allow users to create and manage their own processes instead of being restricted to predefined demo inputs.

The existing demo processes should be treated as editable sample data, not fixed application data.

The application must demonstrate both:

- Operating Systems concepts: CPU scheduling algorithms and process metrics.
- Data Structures & Algorithms concepts: FIFO queue, circular queue, min-heap, priority queue, and event-based execution visualization.

## 2. Technology Stack

Use:

- React with Vite
- TypeScript
- Tailwind CSS
- shadcn/ui
- Lucide React icons
- Axios or Fetch API for backend communication
- Recharts for metric visualizations, where useful
- Custom SVG or CSS for the Gantt chart

Do not introduce unnecessary libraries.

## 3. Architecture

Use a feature-based frontend structure:

```text
frontend/
├── src/
│   ├── components/
│   │   ├── layout/
│   │   └── ui/
│   ├── features/
│   │   ├── processes/
│   │   │   ├── ProcessForm.tsx
│   │   │   ├── ProcessTable.tsx
│   │   │   └── ProcessEditor.tsx
│   │   ├── simulation/
│   │   │   ├── AlgorithmSelector.tsx
│   │   │   ├── SimulationControls.tsx
│   │   │   └── SimulationResults.tsx
│   │   ├── gantt/
│   │   │   ├── GanttChart.tsx
│   │   │   └── PlaybackControls.tsx
│   │   ├── visualization/
│   │   │   ├── DataStructureVisualizer.tsx
│   │   │   ├── EventTimeline.tsx
│   │   │   └── MetricsPanel.tsx
│   ├── hooks/
│   ├── lib/
│   │   └── api.ts
│   ├── types/
│   ├── App.tsx
│   └── main.tsx
├── .env.example
└── package.json
```

The exact component organization can be adjusted if it improves maintainability.

## 4. Main UI Sections

Create a clean dashboard with these sections:

1. Header: application name and short description.
2. Process Input Panel: add, edit, remove, and manage processes.
3. Algorithm Configuration: choose scheduling algorithm and its parameters.
4. Simulation Controls: run simulation and control playback.
5. Gantt Chart: visualize CPU execution.
6. Metrics Dashboard: show process and average metrics.
7. DSA Visualization: display queue, circular queue, and heap operations.
8. Event Timeline: display scheduling and data structure events.

Use a responsive layout. Keep the interface clear and suitable for a university project demonstration.

## 5. Process Management — Important Requirement

This is a core requirement.

The user must be able to enter their own process inputs through the UI.

### Process fields

Each process must contain:

| Field        | Type    | Validation                            |
| ------------ | ------- | ------------------------------------- |
| PID          | String  | Required, unique, max 32 characters   |
| Arrival Time | Integer | Required, minimum 0                   |
| Burst Time   | Integer | Required, minimum 0                   |
| Priority     | Integer | Required only for Priority Scheduling |

### Required functionality

- Add Process: create a new process using a form or dialog.
- Edit Process: modify an existing process.
- Delete Process: remove a process.
- Clear All: remove all processes after confirmation.
- Load Demo Data: insert sample processes into the editor.
- Reset Demo Data: restore the original sample dataset.
- Process Count: display the current number of processes.

### Demo data behavior

The current predefined demo inputs must NOT be hardcoded as the only available processes.

Instead:

- Load demo data as the initial editable dataset.
- Allow users to change every process field.
- Allow users to add and remove rows.
- Allow users to replace the entire dataset with their own inputs.
- Do not automatically overwrite user-entered data when changing algorithms.

Use a process table with an Add Process button and clear edit/delete actions.

Validate inputs before sending them to the backend:

- PID cannot be empty.
- PID must be unique.
- Arrival time cannot be negative.
- Burst time cannot be negative.
- Priority must be provided for every process when Priority Scheduling is selected.
- Zero burst time must remain valid.

Do not impose an arbitrary maximum process count unless there is a documented technical reason.

## 6. Algorithm Configuration

Provide a selector for algorithms.

Support all algorithms returned by the backend:

- FCFS
- SJF Non-preemptive
- SRTF
- Priority Scheduling
- Round Robin

Use `GET /api/algorithms` to retrieve available algorithms and their metadata.

Do not hardcode algorithm requirements if the API provides them.

### Conditional parameters

- Priority Scheduling: show priority fields and optional aging controls.
- Round Robin: show a required time quantum input.
- Other algorithms: hide irrelevant configuration options.

Priority aging:

- Provide an enable/disable control.
- Show aging threshold when enabled.
- Use the backend's default threshold when appropriate.

Changing an algorithm should not erase process inputs.

## 7. Backend Integration

Backend is the source of truth for all scheduling calculations.

Configure:

```env
VITE_API_BASE_URL=http://localhost:8000/api
```

Use these endpoints:

### GET /algorithms

Retrieve available scheduling algorithms.

### GET /health

Check backend availability.

### POST /simulate

Send the simulation request.

Example request:

```json
{
  "algorithm": "fcfs",
  "processes": [
    {
      "pid": "P1",
      "arrival_time": 0,
      "burst_time": 5,
      "priority": 2
    },
    {
      "pid": "P2",
      "arrival_time": 2,
      "burst_time": 3,
      "priority": 1
    }
  ],
  "time_quantum": null,
  "aging": {
    "enabled": false,
    "threshold": 5
  }
}
```

Adapt optional fields to the selected algorithm where appropriate.

Do not assume the example algorithm identifier is the only valid identifier. Use the IDs returned by `/algorithms`.

### Expected response

The backend returns:

- `algorithm`
- `gantt`
- `processes`
- `averages`
- `total_idle_time`
- `events`
- `summary`

Use the actual response field names and types.

Process metrics include:

- `start_time`
- `completion_time`
- `turnaround_time`
- `waiting_time`
- `response_time`

Average metrics include:

- `average_turnaround_time`
- `average_waiting_time`
- `average_response_time`
- `cpu_utilization`

Do not calculate scheduling results independently in the frontend.

## 8. Gantt Chart

Create a visual timeline based on the backend's `gantt` array.

Each segment contains:

- PID
- Start time
- End time
- Duration

Requirements:

- Display process execution blocks.
- Display start and end timestamps.
- Show idle CPU periods clearly.
- Use consistent colors for process IDs.
- Display a time axis.
- Handle different process counts and large execution times.
- Highlight the currently active segment during playback.

The chart must use actual backend results, not manually constructed sample schedules.

## 9. Step-by-Step Playback

Implement:

- Start
- Pause
- Step Forward
- Reset
- Playback Speed

The backend calculates the complete simulation first. The frontend then replays its Gantt segments and ordered events.

Use the `sequence` field of events to preserve event ordering.

Create a playback state/reducer that tracks the current event index and execution position.

Expected behavior:

- Start: begin automatic playback.
- Pause: stop automatic playback without losing position.
- Step: advance one event or the next meaningful simulation state.
- Reset: return to the initial state.
- Speed: adjust playback interval.

Playback must be deterministic.

Do not execute a second scheduling algorithm in the frontend.

## 10. DSA Visualization

This is an important part of the university DSA demonstration.

Create a visualization panel that explains the data structure used by the selected algorithm.

Examples:

| Algorithm   | Data structure            |
| ----------- | ------------------------- |
| FCFS        | FIFO Queue                |
| SJF         | Min-Heap / Priority Queue |
| SRTF        | Min-Heap / Priority Queue |
| Priority    | Min-Heap / Priority Queue |
| Round Robin | Circular Queue            |

Use the backend's event stream to visualize operations.

Show:

- Enqueue
- Dequeue
- Heap insertion
- Heap removal
- Heap comparisons
- Heap swaps
- Heapify operations
- Preemption
- Process completion
- CPU idle events

Highlight the current operation during playback.

Display the event description and relevant details.

Important:

- Do not invent queue or heap states.
- Use event details to reconstruct the visual state.
- If the current event payload does not contain enough information to reconstruct a data structure state accurately, document the missing information and request a minimal backend improvement.
- Do not silently display fabricated states.

## 11. Metrics Dashboard

After simulation, display:

### Summary cards

- Process count
- Total burst time
- Total execution time
- Total idle time
- Context switches
- CPU utilization

### Process metrics table

Display PID, arrival time, burst time, priority, start time, completion time, turnaround time, waiting time, and response time.

### Average metrics

Display:

- Average turnaround time
- Average waiting time
- Average response time
- CPU utilization

Use clear formatting and appropriate decimal precision.

## 12. Edge Cases

The UI must handle:

- Empty process list.
- Duplicate PIDs.
- Zero arrival time.
- Zero burst time.
- All processes having zero burst time.
- Multiple processes arriving simultaneously.
- Same burst times.
- Same priority values.
- Idle CPU intervals.
- Missing priority values.
- Missing Round Robin quantum.
- Invalid API responses.
- Backend unavailable or disconnected.

Show understandable validation and error messages.

Do not crash or display misleading charts for empty or zero-duration simulations.

## 13. UI/UX Requirements

- Modern, clean dashboard.
- Responsive on desktop, tablet, and mobile.
- Use shadcn/ui components.
- Use accessible labels and keyboard-friendly controls.
- Use clear visual distinction between editable inputs and simulation results.
- Add loading indicators during API requests.
- Disable Run Simulation while a request is in progress.
- Show helpful empty states before the first simulation.
- Preserve user inputs when a simulation request fails.
- Use confirmation dialogs for destructive actions.

Avoid excessive animations and unnecessary decorative components.

## 14. Testing

Add frontend tests for:

- Adding, editing, and deleting processes.
- Duplicate PID validation.
- Zero burst-time input.
- Algorithm-specific fields.
- API request payload construction.
- API error handling.
- Playback Start, Pause, Step, and Reset.
- Event ordering.
- Gantt chart rendering.
- Empty and zero-duration simulation results.

## 15. Development Rules

1. Inspect the existing backend API and response schemas before implementation.
2. Do not modify backend scheduling algorithms unless a genuine API limitation is identified.
3. Do not duplicate FCFS, SJF, SRTF, Priority, or Round Robin logic in TypeScript.
4. Do not use hardcoded demo results as actual simulation results.
5. Demo processes are editable starter data only.
6. Keep API communication in a dedicated service module.
7. Keep TypeScript types aligned with backend Pydantic schemas.
8. Separate process input state from simulation result state.
9. Keep playback state separate from the original API response.
10. Implement in small, testable components.

## 16. Acceptance Criteria

The implementation is complete when:

- [ ] Users can add their own processes.
- [ ] Users can edit and delete existing processes.
- [ ] Demo processes are editable and replaceable.
- [ ] Users can select every supported algorithm.
- [ ] Algorithm-specific parameters appear correctly.
- [ ] The frontend sends valid requests to FastAPI.
- [ ] Actual backend results appear in the UI.
- [ ] Gantt chart correctly represents execution and idle time.
- [ ] Playback controls work deterministically.
- [ ] DSA events are displayed in chronological order.
- [ ] Queue and heap visualizations reflect available backend events.
- [ ] Metrics are displayed correctly.
- [ ] Edge cases and API errors are handled.
- [ ] Frontend tests pass.
- [ ] README documents setup and usage.

**Final instruction to the coding agent:** First inspect the existing repository and backend API. Then produce an implementation plan before writing code. Implement the frontend incrementally, test each feature, and do not change working backend algorithms just to simplify frontend development.
