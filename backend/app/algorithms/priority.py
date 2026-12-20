from __future__ import annotations

from app.algorithms.base import (
    IDLE_PID,
    BaseAlgorithm,
    Process,
    ScheduleResult,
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
        logger = EventLogger()
        self.complete_zero_burst(processes, logger)

        active = sorted(
            (process for process in processes if process.burst_time > 0),
            key=lambda item: (item.arrival_time, item.input_index),
        )

        clock = 0
        next_index = 0
        segments: list[Segment] = []
        previous_pid: str | None = None
        completed = 0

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

        heap: MinHeap[Process] = MinHeap(key=heap_key)

        def admit() -> None:
            nonlocal next_index
            while next_index < len(active) and active[next_index].arrival_time <= clock:
                process = active[next_index]
                heap.insert(process)
                logger.log(
                    "heap_insert",
                    clock,
                    process.pid,
                    f"Inserted {process.pid} (priority={process.priority}) into min-heap",
                    key=list(heap_key(process)),
                )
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

            if options.aging_enabled:
                ready = list(heap)
                heap = MinHeap(key=heap_key)
                heap.build(ready)
                logger.log(
                    "heap_reorder",
                    clock,
                    None,
                    f"Rebuilt min-heap with aged priorities at t={clock}",
                    items=[process.pid for process in ready],
                )

            process = heap.extract_min()
            logger.log(
                "heap_extract",
                clock,
                process.pid,
                f"Extracted {process.pid} (priority={process.priority}) from min-heap",
                key=list(heap_key(process)),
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
