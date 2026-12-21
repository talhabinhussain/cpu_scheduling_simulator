from __future__ import annotations

from app.algorithms import ALGORITHM_CLASSES, BaseAlgorithm, SchedulingError, get_algorithm
from app.algorithms.base import Process, Segment, SimulationOptions
from app.schemas.results import (
    AlgorithmInfo,
    AverageMetricsResponse,
    EventResponse,
    GanttSegment,
    ProcessMetricsResponse,
    SimulationResponse,
    SimulationSummary,
)
from app.schemas.simulation import SimulationRequest
from app.utils.metrics import compute_process_metrics, compute_summary


def algorithm_info(algorithm: BaseAlgorithm) -> AlgorithmInfo:
    parameters: list[str] = ["processes"]
    if algorithm.requires_priority:
        parameters.append("priority")
    if algorithm.requires_time_quantum:
        parameters.append("time_quantum")
    if algorithm.id == "priority":
        parameters.append("aging (optional)")
    return AlgorithmInfo(
        id=algorithm.id,
        name=algorithm.name,
        description=algorithm.description,
        requires_priority=algorithm.requires_priority,
        requires_time_quantum=algorithm.requires_time_quantum,
        parameters=parameters,
    )


def list_algorithms() -> list[AlgorithmInfo]:
    return [algorithm_info(algorithm_class()) for algorithm_class in ALGORITHM_CLASSES.values()]


def merge_segments(segments: list[Segment]) -> list[Segment]:
    merged: list[Segment] = []
    for segment in segments:
        if segment.end <= segment.start:
            continue
        if merged and merged[-1].pid == segment.pid and merged[-1].end == segment.start:
            previous = merged[-1]
            merged[-1] = Segment(previous.pid, previous.start, segment.end)
        else:
            merged.append(segment)
    return merged


def simulate(request: SimulationRequest) -> SimulationResponse:
    algorithm = get_algorithm(request.algorithm)

    if algorithm.requires_priority:
        missing = [process.pid for process in request.processes if process.priority is None]
        if missing:
            raise SchedulingError(
                "Priority Scheduling requires a priority value for every process. "
                f"Missing for: {', '.join(missing)}",
                code="missing_priority",
            )

    if algorithm.requires_time_quantum and request.time_quantum is None:
        raise SchedulingError(
            "Round Robin requires a positive time_quantum",
            code="missing_time_quantum",
        )

    processes = [
        Process(
            pid=process.pid,
            arrival_time=process.arrival_time,
            burst_time=process.burst_time,
            priority=process.priority,
            input_index=index,
        )
        for index, process in enumerate(request.processes)
    ]

    aging_enabled = request.aging.enabled if request.aging is not None else False
    aging_threshold = request.aging.threshold if request.aging is not None else 5
    options = SimulationOptions(
        time_quantum=request.time_quantum,
        aging_enabled=aging_enabled,
        aging_threshold=aging_threshold,
    )

    result = algorithm.schedule(processes, options)

    segments = merge_segments(result.segments)
    metrics = compute_process_metrics(result.processes)
    summary = compute_summary(metrics, segments)

    gantt = [
        GanttSegment(
            pid=segment.pid,
            start=segment.start,
            end=segment.end,
            duration=segment.duration,
        )
        for segment in segments
    ]

    events = [
        EventResponse(
            sequence=event.sequence,
            category=event.category,
            type=event.type,
            time=event.time,
            pid=event.pid,
            description=event.description,
            details=event.details,
        )
        for event in result.events
    ]

    context_switches = sum(1 for event in result.events if event.type == "context_switch")

    return SimulationResponse(
        algorithm=algorithm_info(algorithm),
        gantt=gantt,
        processes=[
            ProcessMetricsResponse(
                pid=item.pid,
                arrival_time=item.arrival_time,
                burst_time=item.burst_time,
                priority=item.priority,
                start_time=item.start_time,
                completion_time=item.completion_time,
                turnaround_time=item.turnaround_time,
                waiting_time=item.waiting_time,
                response_time=item.response_time,
            )
            for item in metrics
        ],
        averages=AverageMetricsResponse(
            average_turnaround_time=summary.average_turnaround_time,
            average_waiting_time=summary.average_waiting_time,
            average_response_time=summary.average_response_time,
            cpu_utilization=summary.cpu_utilization,
        ),
        total_idle_time=summary.total_idle_time,
        events=events,
        summary=SimulationSummary(
            process_count=len(request.processes),
            total_burst_time=sum(process.burst_time for process in request.processes),
            total_time=summary.total_time,
            total_idle_time=summary.total_idle_time,
            context_switches=context_switches,
        ),
    )
