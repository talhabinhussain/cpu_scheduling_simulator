from __future__ import annotations

from dataclasses import dataclass

from app.algorithms.base import IDLE_PID, Process, Segment


@dataclass
class ProcessMetrics:
    pid: str
    arrival_time: int
    burst_time: int
    priority: int | None
    start_time: int
    completion_time: int
    turnaround_time: int
    waiting_time: int
    response_time: int


@dataclass
class SummaryMetrics:
    average_turnaround_time: float
    average_waiting_time: float
    average_response_time: float
    cpu_utilization: float
    total_idle_time: int
    total_time: int


def compute_process_metrics(processes: list[Process]) -> list[ProcessMetrics]:
    metrics: list[ProcessMetrics] = []
    for process in sorted(processes, key=lambda item: item.input_index):
        arrival = process.arrival_time
        burst = process.burst_time
        completion = process.completion_time if process.completion_time is not None else arrival
        start = process.start_time if process.start_time is not None else arrival
        turnaround = completion - arrival
        waiting = turnaround - burst
        response = start - arrival
        metrics.append(
            ProcessMetrics(
                pid=process.pid,
                arrival_time=arrival,
                burst_time=burst,
                priority=process.priority,
                start_time=start,
                completion_time=completion,
                turnaround_time=turnaround,
                waiting_time=waiting,
                response_time=response,
            )
        )
    return metrics


def compute_total_idle_time(segments: list[Segment]) -> int:
    return sum(segment.duration for segment in segments if segment.pid == IDLE_PID)


def compute_summary(metrics: list[ProcessMetrics], segments: list[Segment]) -> SummaryMetrics:
    count = len(metrics)
    if count == 0:
        return SummaryMetrics(0.0, 0.0, 0.0, 0.0, 0, 0)

    avg_turnaround = sum(item.turnaround_time for item in metrics) / count
    avg_waiting = sum(item.waiting_time for item in metrics) / count
    avg_response = sum(item.response_time for item in metrics) / count

    total_time = segments[-1].end if segments else 0
    idle_time = compute_total_idle_time(segments)
    utilization = (total_time - idle_time) / total_time if total_time > 0 else 0.0

    return SummaryMetrics(
        average_turnaround_time=round(avg_turnaround, 4),
        average_waiting_time=round(avg_waiting, 4),
        average_response_time=round(avg_response, 4),
        cpu_utilization=round(utilization, 4),
        total_idle_time=idle_time,
        total_time=total_time,
    )
