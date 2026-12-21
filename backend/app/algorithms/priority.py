from __future__ import annotations

from typing import Any

from app.algorithms.base import (
    IDLE_PID,
    BaseAlgorithm,
    Process,
    ScheduleResult,
    SchedulingError,
    Segment,
    SimulationOptions,
)
from app.structures.min_heap import MinHeap
from app.utils.event_logger import EventLogger


class PriorityAlgorithm(BaseAlgorithm):
    """Non-preemptive Priority Scheduling using a min-heap (lower value = higher priority)."""

    id = "priority"
    name = "Priority Scheduling - Non-preemptive"
    description = (
        "Non-preemptive scheduling that picks the highest-priority process "
        "(lower number wins) from a min-heap. Optional aging reduces effective "
        "priority value by 1 every `aging_threshold` time units spent waiting."
    )
    requires_priority = True

    def schedule(self, processes: list[Process], options: SimulationOptions) -> ScheduleResult:
        if options.aging_enabled and options.aging_threshold <= 0:
            raise SchedulingError(
                "aging_threshold must be a positive integer for Priority aging",
                code="invalid_aging_threshold",
            )

        logger = EventLogger()
        self.complete_zero_burst(processes, logger)

        active = sorted(
            (process for process in processes if process.burst_time > 0),
            key=lambda item: (item.arrival_time, item.input_index),
        )

        clock = 0

        def priority_value(process: Process, now: int) -> int:
            base = process.priority if process.priority is not None else 0
            if not options.aging_enabled:
                return base
            waited = max(0, now - process.arrival_time)
            return base - waited // options.aging_threshold

        def heap_key(process: Process) -> tuple[int, int, int]:
            return (
                priority_value(process, clock),
                process.arrival_time,
                process.input_index,
            )

        def on_heap_event(
            event_type: str, pid: str | None, description: str, details: dict[str, Any]
        ) -> None:
            logger.log(event_type, clock, pid, description, **details)

        heap: MinHeap[Process] = MinHeap(
            key=heap_key,
            on_event=on_heap_event,
            label=lambda item: item.pid,
        )

        next_index = 0
        segments: list[Segment] = []
        previous_pid: str | None = None
        completed = 0

        def admit() -> None:
            nonlocal next_index
            while next_index < len(active) and active[next_index].arrival_time <= clock:
                process = active[next_index]
                self.log_arrival(process, logger, clock)
                heap.insert(process)
                next_index += 1

        admit()

        while completed < len(active):
            if heap.is_empty():
                idle_start = clock
                clock = active[next_index].arrival_time
                segments.append(Segment(IDLE_PID, idle_start, clock))
                logger.log(
                    "cpu_idle",
                    idle_start,
                    None,
                    f"CPU idle from {idle_start} to {clock}",
                    start=idle_start,
                    end=clock,
                )
                previous_pid = None
                admit()
                continue

            if options.aging_enabled and heap.size() > 1:
                ready = list(heap)
                logger.log(
                    "heap_reorder",
                    clock,
                    None,
                    f"Rebuilt min-heap with aged priorities at t={clock}",
                    reason="priority aging",
                    items=[process.pid for process in ready],
                    aged_keys={process.pid: priority_value(process, clock) for process in ready},
                )
                heap = MinHeap(
                    key=heap_key,
                    on_event=on_heap_event,
                    label=lambda item: item.pid,
                )
                heap.build(ready)

            process = heap.extract_min()
            effective_priority = priority_value(process, clock)
            logger.log(
                "process_select",
                clock,
                process.pid,
                f"Selected {process.pid} with effective priority {effective_priority}",
                reason="lowest effective priority value (highest priority)",
                base_priority=process.priority,
                effective_priority=effective_priority,
                waited=max(0, clock - process.arrival_time),
                key=list(heap_key(process)),
                heap_size=heap.size(),
            )

            if previous_pid is not None and previous_pid != process.pid:
                logger.log(
                    "context_switch",
                    clock,
                    process.pid,
                    f"Context switch from {previous_pid} to {process.pid}",
                    from_pid=previous_pid,
                    to_pid=process.pid,
                )

            start = clock
            process.start_time = start
            end = start + process.burst_time
            segments.append(Segment(process.pid, start, end))
            logger.log(
                "process_execute",
                start,
                process.pid,
                f"Executed {process.pid} from {start} to {end}",
                start=start,
                end=end,
            )
            clock = end
            process.remaining_time = 0
            process.completion_time = clock
            logger.log(
                "process_complete",
                clock,
                process.pid,
                f"Process {process.pid} completed at {clock}",
                completion_time=clock,
            )
            previous_pid = process.pid
            completed += 1
            admit()

        return ScheduleResult(
            algorithm=self.id,
            processes=processes,
            segments=segments,
            events=logger.events(),
        )
