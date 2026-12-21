from __future__ import annotations

from app.algorithms.base import (
    IDLE_PID,
    BaseAlgorithm,
    Process,
    ScheduleResult,
    SchedulingError,
    Segment,
    SimulationOptions,
)
from app.structures.circular_queue import CircularQueue
from app.utils.event_logger import EventLogger


class RoundRobinAlgorithm(BaseAlgorithm):
    """Round Robin: preemptive time-sharing using a circular queue."""

    id = "round_robin"
    name = "Round Robin (RR)"
    description = "Preemptive time-sharing scheduling using a circular queue and a time quantum."
    requires_time_quantum = True

    def schedule(self, processes: list[Process], options: SimulationOptions) -> ScheduleResult:
        quantum = options.time_quantum
        if quantum is None or quantum <= 0:
            raise SchedulingError(
                "time_quantum must be a positive integer for Round Robin",
                code="invalid_time_quantum",
            )

        logger = EventLogger()
        self.complete_zero_burst(processes, logger)

        active = sorted(
            (process for process in processes if process.burst_time > 0),
            key=lambda item: (item.arrival_time, item.input_index),
        )
        count = len(active)
        segments: list[Segment] = []

        if count == 0:
            return ScheduleResult(
                algorithm=self.id,
                processes=processes,
                segments=segments,
                events=logger.events(),
            )

        queue: CircularQueue[Process] = CircularQueue(capacity=count)
        clock = 0
        next_index = 0
        previous_pid: str | None = None

        def admit() -> None:
            nonlocal next_index
            while next_index < count and active[next_index].arrival_time <= clock:
                process = active[next_index]
                self.log_arrival(process, logger, clock)
                queue.enqueue(process)
                logger.log(
                    "queue_enqueue",
                    clock,
                    process.pid,
                    f"Enqueued {process.pid} into circular queue (size={queue.size()})",
                    queue_size=queue.size(),
                    arrival_time=process.arrival_time,
                )
                next_index += 1

        admit()

        while next_index < count or not queue.is_empty():
            if queue.is_empty():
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

            process = queue.dequeue()
            logger.log(
                "queue_dequeue",
                clock,
                process.pid,
                f"Dequeued {process.pid} from circular queue (size={queue.size()})",
                queue_size=queue.size(),
            )
            logger.log(
                "process_select",
                clock,
                process.pid,
                f"Selected {process.pid} from the circular queue front "
                f"(remaining={process.remaining_time})",
                reason="front of circular queue",
                queue_size=queue.size(),
                remaining_time=process.remaining_time,
                time_quantum=quantum,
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

            if process.start_time is None:
                process.start_time = clock

            run_time = min(quantum, process.remaining_time)
            start = clock
            end = start + run_time
            remaining_before = process.remaining_time
            segments.append(Segment(process.pid, start, end))
            process.remaining_time -= run_time
            logger.log(
                "process_execute",
                start,
                process.pid,
                f"Executed {process.pid} from {start} to {end} (quantum slice={run_time})",
                start=start,
                end=end,
                run_time=run_time,
                time_quantum=quantum,
                remaining_before=remaining_before,
                remaining_after=process.remaining_time,
            )
            clock = end
            previous_pid = process.pid

            if process.remaining_time == 0:
                process.completion_time = clock
                logger.log(
                    "process_complete",
                    clock,
                    process.pid,
                    f"Process {process.pid} completed at {clock}",
                    completion_time=clock,
                )
                admit()
            else:
                admit()
                queue.enqueue(process)
                logger.log(
                    "queue_enqueue",
                    clock,
                    process.pid,
                    f"Re-queued unfinished {process.pid} into circular queue (size={queue.size()})",
                    reason="time quantum expired with remaining burst time",
                    queue_size=queue.size(),
                    remaining_time=process.remaining_time,
                )

        return ScheduleResult(
            algorithm=self.id,
            processes=processes,
            segments=segments,
            events=logger.events(),
        )
