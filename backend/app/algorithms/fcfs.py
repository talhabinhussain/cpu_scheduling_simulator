from __future__ import annotations

from app.algorithms.base import (
    IDLE_PID,
    BaseAlgorithm,
    Process,
    ScheduleResult,
    Segment,
    SimulationOptions,
)
from app.structures.fifo_queue import FifoQueue
from app.utils.event_logger import EventLogger


class FCFSAlgorithm(BaseAlgorithm):
    """First Come First Serve: non-preemptive scheduling using a FIFO queue."""

    id = "fcfs"
    name = "First Come First Serve (FCFS)"
    description = "Non-preemptive scheduling in arrival order using a FIFO queue."

    def schedule(self, processes: list[Process], options: SimulationOptions) -> ScheduleResult:
        logger = EventLogger()
        self.complete_zero_burst(processes, logger)

        active = sorted(
            (process for process in processes if process.burst_time > 0),
            key=lambda item: (item.arrival_time, item.input_index),
        )

        queue: FifoQueue[Process] = FifoQueue()
        for process in active:
            queue.enqueue(process)
            logger.log(
                "queue_enqueue",
                process.arrival_time,
                process.pid,
                f"Enqueued {process.pid} into FIFO queue",
                arrival_time=process.arrival_time,
            )

        clock = 0
        segments: list[Segment] = []
        previous_pid: str | None = None

        while not queue.is_empty():
            process = queue.dequeue()
            logger.log(
                "queue_dequeue",
                max(clock, process.arrival_time),
                process.pid,
                f"Dequeued {process.pid} from FIFO queue",
            )

            if clock < process.arrival_time:
                idle_start = clock
                clock = process.arrival_time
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

        return ScheduleResult(
            algorithm=self.id,
            processes=processes,
            segments=segments,
            events=logger.events(),
        )
