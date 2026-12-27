# CPU Scheduling Simulator — Frontend Improvement Specification

## 1. Objective

Improve the existing CPU Scheduling Simulator into a fully functional, interactive and viva-ready DSA educational application.

The primary focus is to demonstrate the actual internal working of scheduling algorithms and their underlying data structures, rather than simply displaying scheduling results.

**Important:** This is an improvement to the existing project, not a complete rewrite.

Repository: `talhabinhussain/cpu_scheduling_simulator`

## 2. Existing Architecture

The project already has:

- Frontend: React, TypeScript, Vite, Tailwind CSS and shadcn-style UI components.
- Backend: Python 3.13, FastAPI and Pydantic.
- Custom DSA implementations:
  - FIFO Queue
  - Circular Queue
  - Binary Min-Heap
- Five scheduling algorithms:
  - FCFS
  - SJF (Non-preemptive)
  - SRTF
  - Priority (Non-preemptive, optional aging)
  - Round Robin
- Structured event logging.
- Gantt chart and playback.
- Process metrics and performance dashboard.
- Algorithm comparison and data export.

Inspect the existing implementation before modifying anything.

## 3. Critical Requirements

### 3.1 Connect the Real Backend

Currently, the deployed frontend displays bundled demonstration data when `NEXT_PUBLIC_API_URL` is missing.

Requirements:

1. Verify the Vercel environment variable configuration.
2. Configure the correct deployed FastAPI backend URL.
3. Verify API connectivity using `/api/health`.
4. Retrieve algorithms using `/api/algorithms`.
5. Execute simulations using `POST /api/simulate`.
6. Use actual backend responses for Gantt charts, metrics and events.
7. Enable process addition, editing and deletion when the API is connected.
8. Display meaningful connection errors if the API is unavailable.

Keep demo mode as an optional fallback, but clearly distinguish it from live simulation.

Never silently present static demo results as live calculations.

Do not replace the existing API architecture unnecessarily.

### 3.2 Interactive DSA Visualization

This is the most important feature to improve.

Create a dedicated visualization section that displays the actual data structure used by the selected algorithm.

**A. FCFS — FIFO Queue**

Display:
- Front and rear indicators.
- Process insertion (enqueue).
- Process removal (dequeue).
- Current queue contents.
- Queue size.

**B. SJF — Min-Heap**

Display:
- Binary heap as a tree.
- Array representation of the heap.
- Parent-child relationships.
- Heap insertion.
- Heap extraction.
- Heapify-up and heapify-down.
- Comparison and swap operations.

**C. SRTF — Min-Heap**

Display:
- Remaining burst time for every process.
- Current minimum-remaining-time process.
- Heap insertion and extraction.
- Preemption when a newly arrived process has a shorter remaining time.
- Heap reordering.

**D. Priority — Min-Heap**

Display:
- Process priority values.
- Lower numerical value means higher priority.
- Heap ordering and tie-breaking.
- Effective priority when aging is enabled.
- Priority updates and heap rebuilds.

**E. Round Robin — Circular Queue**

Display:
- Circular arrangement of processes.
- Front and rear pointers.
- Dequeue and enqueue operations.
- Current running process.
- Remaining burst time.
- Time quantum expiration.
- Re-queueing of unfinished processes.

All visualizations must use actual backend event data.

Do not create fake queue or heap operations for presentation purposes.

### 3.3 Event Log Improvements

The backend already generates structured events.

Use the existing event response rather than implementing a second event-generation system.

Display events including:

- Process arrival.
- Queue enqueue/dequeue.
- Heap insert/extract.
- Heap comparisons and swaps.
- Heapify operations.
- Process selection.
- Process execution.
- Process completion.
- Preemption.
- Context switches.
- CPU idle periods.

Requirements:

- Display timestamp, event type, process ID and description.
- Highlight the currently selected event.
- Show relevant event details.
- Keep the existing event category filters.
- Maintain chronological order.
- Preserve deterministic event sequence numbers.

Filtering must not break playback synchronization.

### 3.4 Playback Improvements

Preserve existing controls:

- Start
- Pause
- Step Forward
- Step Backward
- Reset
- Playback Speed

Synchronize the following using one playback state:

1. Gantt chart.
2. Execution event log.
3. DSA visualization.
4. Current simulation time.
5. Running process indicator.

When the user steps through an event, the corresponding data structure operation should become visible.

The reset button must restore the initial visualization state.

Playback must use the complete event sequence, not a separately generated frontend timeline.

## 4. Algorithm Configuration

Improve the existing algorithm configuration panel.

### Round Robin

- Allow the user to configure time quantum.
- Reject zero and negative values.
- Explain how quantum affects CPU sharing and context switches.

### Priority Scheduling

- Allow priority values for individual processes.
- Explain that lower numerical priority means higher scheduling priority.
- Add an optional aging toggle.
- Allow configuration of the aging threshold.
- Explain how aging reduces starvation.

Do not add preemptive Priority Scheduling unless its backend implementation and tests are explicitly added and verified.

## 5. Algorithm Learning Panel

Add an educational panel that changes according to the selected algorithm.

Display:

- Algorithm name.
- Scheduling type (preemptive/non-preemptive).
- Working principle.
- Data structure used.
- Why that data structure is appropriate.
- Selection and tie-breaking rules.
- Advantages and disadvantages.
- Time complexity.
- Auxiliary space complexity.

Use the existing backend README complexity documentation as the reference.

Clearly distinguish core algorithm complexity from additional event-logging and event-sorting costs.

## 6. Metrics and Dashboard

Preserve the existing performance dashboard.

Verify that it displays correct values for:

- Completion Time (CT).
- Turnaround Time (TAT).
- Waiting Time (WT).
- Response Time (RT).
- Average turnaround time.
- Average waiting time.
- Average response time.
- CPU utilization.
- Throughput.
- Total idle time.
- Context switches.

Ensure all charts and comparison results are calculated from actual backend responses.

Do not change metric formulas merely to make the dashboard look better.

## 7. Edge Cases and Validation

Verify the application using:

1. Empty process list.
2. One process.
3. Multiple processes with identical arrival times.
4. Identical burst times.
5. Identical priorities.
6. CPU idle before the first arrival.
7. CPU idle between processes.
8. Zero burst time.
9. Very small Round Robin quantum.
10. Large Round Robin quantum.
11. Priority aging enabled and disabled.
12. Multiple simultaneous arrivals.
13. Processes with different input orders.

Ensure no invalid Gantt segments, negative waiting times or incorrect completion metrics are displayed.

## 8. UI and UX Requirements

Preserve the existing visual identity.

Keep:
- Dark theme.
- Purple/blue accent colors.
- Existing cards and typography.
- Gantt chart design.
- Performance charts.
- Process results table.
- Existing comparison section.

Improve:
- DSA visualization layout.
- Playback and event highlighting.
- Responsive behavior.
- Empty states.
- Loading states.
- Error messages.
- Tooltips explaining technical operations.

Avoid unnecessary animations and excessive visual complexity.

## 9. Implementation Guidelines

Follow these rules:

1. Inspect existing components before creating new ones.
2. Reuse existing API functions, types and UI components.
3. Do not duplicate scheduling algorithms in TypeScript.
4. Do not use frontend-generated fake events.
5. Do not replace custom Python data structures with built-in alternatives.
6. Keep scheduling logic inside the Python backend.
7. Keep playback and visualization logic inside the frontend.
8. Keep API contracts compatible with the existing backend.
9. Avoid unnecessary dependencies.
10. Do not remove existing features.
11. Do not rewrite working backend algorithms without identifying a specific correctness issue.
12. Add or update tests for modified functionality.

## 10. Testing and Acceptance Criteria

The improvement is complete when:

- [ ] Deployed frontend connects to the real FastAPI backend.
- [ ] Users can add, edit and remove processes.
- [ ] All five algorithms work with custom workloads.
- [ ] Round Robin quantum works correctly.
- [ ] Priority aging can be enabled and configured.
- [ ] FIFO operations are visually demonstrated.
- [ ] Circular queue operations are visually demonstrated.
- [ ] Min-heap operations are visually demonstrated.
- [ ] Actual backend events drive the visualization.
- [ ] Playback controls remain synchronized.
- [ ] Gantt chart matches backend execution segments.
- [ ] All scheduling metrics are correct.
- [ ] Edge cases are handled.
- [ ] Existing dashboard and export functionality remain operational.
- [ ] Responsive layout works on desktop and mobile.
- [ ] Backend tests pass.
- [ ] Frontend build succeeds.

## 11. Final Deliverables

Provide:

1. Updated frontend implementation.
2. Working live backend integration.
3. Interactive DSA visualizations.
4. Synchronized event playback.
5. Algorithm learning and complexity explanations.
6. Updated tests.
7. Updated project documentation.
8. A summary of changed files and implementation decisions.

At completion, report any requirements that could not be implemented and explain why.

**Final objective:** A professional CPU scheduling simulator that demonstrates not only what each scheduling algorithm produces, but also how the underlying data structures make every scheduling decision.