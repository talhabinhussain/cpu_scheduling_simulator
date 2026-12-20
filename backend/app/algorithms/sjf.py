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


class SJFAlgorithm(BaseAlgorithm):
    """Shortest Job First: non-preemptive scheduling using a min-heap."""

    id = "sjf"
    name = "Shortest Job First (SJF) - Non-preemptive"
    description = "Non-preemptive scheduling that picks the shortest burst time from a min-heap."

    def schedule(self, processes: list[Process], options: SimulationOptions) -> ScheduleResult:
        logger = EventLogger()
        self.complete_zero_burst(processes, logger)

        active = sorted(
            (process for process in processes if process.burst_time > 0),
            key=lambda item: (item.arrival_time, item.input_index),
        )

        heap: MinHeap[Process] = MinHeap(
            key=lambda item: (item.burst_time, item.arrival_time, item.input_index)
        )

        clock = 0
        next_index = 0
        segments: list[Segment] = []
        previous_pid: str | None = None
        completed = 0

        while completed < len(active):
            while next_index < len(active) and active[next_index].arrival_time <= clock:
                process = active[next_index]
                heap.insert(process)
                logger.log(
                    "heap_insert",
                    clock,
                    process.pid,
                    f"Inserted {process.pid} (burst={process.burst_time}) into min-heap",
                    key=[process.burst_time, process.arrival_time, process.input_index],
                )
                next_index += 1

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
                continue

            process = heap.extract_min()
            logger.log(
                "heap_extract",
                clock,
                process.pid,
                f"Extracted {process.pid} (burst={process.burst_time}) from min-heap",
                key=[process.burst_time, process.arrival_time, process.input_index],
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

        return ScheduleResult(
            algorithm=self.id,
            processes=processes,
            segments=segments,
            events=logger.events(),
        )
