from __future__ import annotations

from typing import Any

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


class SRTFAlgorithm(BaseAlgorithm):
    """Shortest Remaining Time First: preemptive SJF using a min-heap."""

    id = "srtf"
    name = "Shortest Remaining Time First (SRTF)"
    description = (
        "Preemptive scheduling that always runs the process with the least remaining time."
    )

    def schedule(self, processes: list[Process], options: SimulationOptions) -> ScheduleResult:
        logger = EventLogger()
        self.complete_zero_burst(processes, logger)

        active = sorted(
            (process for process in processes if process.burst_time > 0),
            key=lambda item: (item.arrival_time, item.input_index),
        )

        clock = 0

        def on_heap_event(
            event_type: str, pid: str | None, description: str, details: dict[str, Any]
        ) -> None:
            logger.log(event_type, clock, pid, description, **details)

        heap: MinHeap[Process] = MinHeap(
            key=lambda item: (item.remaining_time, item.arrival_time, item.input_index),
            on_event=on_heap_event,
            label=lambda item: item.pid,
        )

        next_index = 0
        current: Process | None = None
        segments: list[Segment] = []
        previous_pid: str | None = None

        while next_index < len(active) or not heap.is_empty() or current is not None:
            while next_index < len(active) and active[next_index].arrival_time <= clock:
                process = active[next_index]
                self.log_arrival(process, logger, clock)
                heap.insert(process)
                next_index += 1

            if current is None:
                if heap.is_empty():
                    if next_index >= len(active):
                        break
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

                current = heap.extract_min()
                logger.log(
                    "process_select",
                    clock,
                    current.pid,
                    f"Selected {current.pid} with shortest remaining time {current.remaining_time}",
                    reason="shortest remaining time among ready processes",
                    key=[
                        current.remaining_time,
                        current.arrival_time,
                        current.input_index,
                    ],
                    remaining_time=current.remaining_time,
                    arrival_time=current.arrival_time,
                    heap_size=heap.size(),
                )
                if current.start_time is None:
                    current.start_time = clock
                if previous_pid is not None and previous_pid != current.pid:
                    logger.log(
                        "context_switch",
                        clock,
                        current.pid,
                        f"Context switch from {previous_pid} to {current.pid}",
                        from_pid=previous_pid,
                        to_pid=current.pid,
                    )
                previous_pid = current.pid

            next_arrival = active[next_index].arrival_time if next_index < len(active) else None
            finish = clock + current.remaining_time
            run_until = finish
            if next_arrival is not None and next_arrival < finish:
                run_until = next_arrival

            if run_until > clock:
                segments.append(Segment(current.pid, clock, run_until))
                logger.log(
                    "process_execute",
                    clock,
                    current.pid,
                    f"Executed {current.pid} from {clock} to {run_until}",
                    start=clock,
                    end=run_until,
                    remaining_before=current.remaining_time,
                )
                current.remaining_time -= run_until - clock
                clock = run_until

            if current.remaining_time == 0:
                current.completion_time = clock
                logger.log(
                    "process_complete",
                    clock,
                    current.pid,
                    f"Process {current.pid} completed at {clock}",
                    completion_time=clock,
                )
                previous_pid = current.pid
                current = None
                continue

            while next_index < len(active) and active[next_index].arrival_time <= clock:
                process = active[next_index]
                self.log_arrival(process, logger, clock)
                heap.insert(process)
                next_index += 1

            if not heap.is_empty():
                candidate = heap.peek_min()
                current_key = (
                    current.remaining_time,
                    current.arrival_time,
                    current.input_index,
                )
                candidate_key = (
                    candidate.remaining_time,
                    candidate.arrival_time,
                    candidate.input_index,
                )
                if candidate_key < current_key:
                    logger.log(
                        "process_preempt",
                        clock,
                        current.pid,
                        f"Preempted {current.pid} (remaining={current.remaining_time}) "
                        f"in favor of {candidate.pid} (remaining={candidate.remaining_time})",
                        reason="newly ready process has a smaller remaining-time key",
                        preempted_pid=current.pid,
                        by_pid=candidate.pid,
                        current_key=list(current_key),
                        candidate_key=list(candidate_key),
                        current_remaining=current.remaining_time,
                        candidate_remaining=candidate.remaining_time,
                    )
                    heap.insert(current)
                    current = heap.extract_min()
                    logger.log(
                        "process_select",
                        clock,
                        current.pid,
                        f"Selected {current.pid} after preemption with remaining time "
                        f"{current.remaining_time}",
                        reason="preemption by smaller remaining-time key",
                        key=[
                            current.remaining_time,
                            current.arrival_time,
                            current.input_index,
                        ],
                        remaining_time=current.remaining_time,
                        heap_size=heap.size(),
                    )
                    if current.start_time is None:
                        current.start_time = clock
                    logger.log(
                        "context_switch",
                        clock,
                        current.pid,
                        f"Context switch to {current.pid} after preemption",
                        from_pid=previous_pid,
                        to_pid=current.pid,
                    )
                    previous_pid = current.pid

        return ScheduleResult(
            algorithm=self.id,
            processes=processes,
            segments=segments,
            events=logger.events(),
        )
