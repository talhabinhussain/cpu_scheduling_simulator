from __future__ import annotations

from app.algorithms.base import BaseAlgorithm, Process, ScheduleResult, SimulationOptions
from app.services.simulation_service import merge_segments


def make_processes(specs: list[tuple]) -> list[Process]:
    processes: list[Process] = []
    for index, spec in enumerate(specs):
        pid, arrival, burst = spec[0], spec[1], spec[2]
        priority = spec[3] if len(spec) > 3 else None
        processes.append(
            Process(
                pid=pid,
                arrival_time=arrival,
                burst_time=burst,
                priority=priority,
                input_index=index,
            )
        )
    return processes


def run(
    algorithm: BaseAlgorithm,
    specs: list[tuple],
    time_quantum: int | None = None,
    aging_enabled: bool = False,
    aging_threshold: int = 5,
) -> ScheduleResult:
    options = SimulationOptions(
        time_quantum=time_quantum,
        aging_enabled=aging_enabled,
        aging_threshold=aging_threshold,
    )
    return algorithm.schedule(make_processes(specs), options)


def gantt(result: ScheduleResult) -> list[tuple[str, int, int]]:
    return [
        (segment.pid, segment.start, segment.end) for segment in merge_segments(result.segments)
    ]


def by_pid(result: ScheduleResult) -> dict[str, Process]:
    return {process.pid: process for process in result.processes}
