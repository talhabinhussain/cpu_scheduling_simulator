from __future__ import annotations

import pytest

from app.algorithms.base import BaseAlgorithm
from app.algorithms.fcfs import FCFSAlgorithm
from app.algorithms.priority import PriorityAlgorithm
from app.algorithms.round_robin import RoundRobinAlgorithm
from app.algorithms.sjf import SJFAlgorithm
from app.algorithms.srtf import SRTFAlgorithm
from app.utils.metrics import (
    compute_process_metrics,
    compute_summary,
    compute_total_idle_time,
)
from tests.helpers import run


def test_process_metrics_fcfs() -> None:
    result = run(FCFSAlgorithm(), [("P1", 0, 5), ("P2", 1, 3)])
    metrics = {item.pid: item for item in compute_process_metrics(result.processes)}

    p1 = metrics["P1"]
    assert (p1.start_time, p1.completion_time) == (0, 5)
    assert (p1.turnaround_time, p1.waiting_time, p1.response_time) == (5, 0, 0)

    p2 = metrics["P2"]
    assert (p2.start_time, p2.completion_time) == (5, 8)
    assert (p2.turnaround_time, p2.waiting_time, p2.response_time) == (7, 4, 4)


def test_summary_averages_and_utilization() -> None:
    result = run(FCFSAlgorithm(), [("P1", 0, 5), ("P2", 1, 3)])
    metrics = compute_process_metrics(result.processes)
    summary = compute_summary(metrics, result.segments)

    assert summary.average_turnaround_time == 6.0
    assert summary.average_waiting_time == 2.0
    assert summary.average_response_time == 2.0
    assert summary.total_time == 8
    assert summary.total_idle_time == 0
    assert summary.cpu_utilization == 1.0


def test_summary_with_idle_time() -> None:
    result = run(FCFSAlgorithm(), [("P1", 3, 2), ("P2", 5, 1)])
    metrics = compute_process_metrics(result.processes)
    summary = compute_summary(metrics, result.segments)

    assert summary.total_time == 6
    assert summary.total_idle_time == 3
    assert summary.cpu_utilization == 0.5
    assert summary.average_turnaround_time == 1.5
    assert summary.average_waiting_time == 0.0
    assert summary.average_response_time == 0.0


def test_zero_burst_metrics() -> None:
    result = run(FCFSAlgorithm(), [("P1", 2, 0)])
    metrics = compute_process_metrics(result.processes)
    p1 = metrics[0]

    assert p1.completion_time == 2
    assert p1.turnaround_time == 0
    assert p1.waiting_time == 0
    assert p1.response_time == 0

    summary = compute_summary(metrics, result.segments)
    assert summary.total_time == 0
    assert summary.total_idle_time == 0
    assert summary.cpu_utilization == 0.0


def test_idle_time_only_counts_idle_segments() -> None:
    result = run(FCFSAlgorithm(), [("P1", 0, 2), ("P2", 4, 1)])
    assert compute_total_idle_time(result.segments) == 2


def test_empty_metrics_summary() -> None:
    summary = compute_summary([], [])
    assert summary.total_time == 0
    assert summary.cpu_utilization == 0.0
    assert summary.average_turnaround_time == 0.0


@pytest.mark.parametrize(
    ("algorithm", "specs", "quantum", "expected"),
    [
        (
            SJFAlgorithm,
            [("P1", 0, 7), ("P2", 2, 4), ("P3", 4, 1), ("P4", 5, 4)],
            None,
            {
                "P1": (0, 7, 7, 0, 0),
                "P2": (8, 12, 10, 6, 6),
                "P3": (7, 8, 4, 3, 3),
                "P4": (12, 16, 11, 7, 7),
            },
        ),
        (
            SRTFAlgorithm,
            [("P1", 0, 8), ("P2", 1, 4), ("P3", 2, 9), ("P4", 3, 5)],
            None,
            {
                "P1": (0, 17, 17, 9, 0),
                "P2": (1, 5, 4, 0, 0),
                "P3": (17, 26, 24, 15, 15),
                "P4": (5, 10, 7, 2, 2),
            },
        ),
        (
            PriorityAlgorithm,
            [("P1", 0, 4, 3), ("P2", 1, 2, 1), ("P3", 2, 5, 2)],
            None,
            {
                "P1": (0, 4, 4, 0, 0),
                "P2": (4, 6, 5, 3, 3),
                "P3": (6, 11, 9, 4, 4),
            },
        ),
        (
            RoundRobinAlgorithm,
            [("P1", 0, 5), ("P2", 1, 3), ("P3", 2, 1)],
            2,
            {
                "P1": (0, 9, 9, 4, 0),
                "P2": (2, 8, 7, 4, 1),
                "P3": (4, 5, 3, 2, 2),
            },
        ),
    ],
)
def test_process_metrics_match_manual_calculations(
    algorithm: type[BaseAlgorithm],
    specs: list[tuple],
    quantum: int | None,
    expected: dict[str, tuple[int, int, int, int, int]],
) -> None:
    result = run(algorithm(), specs, time_quantum=quantum)
    metrics = {item.pid: item for item in compute_process_metrics(result.processes)}

    for pid, values in expected.items():
        actual = metrics[pid]
        assert (
            actual.start_time,
            actual.completion_time,
            actual.turnaround_time,
            actual.waiting_time,
            actual.response_time,
        ) == values


@pytest.mark.parametrize(
    ("algorithm", "specs", "quantum", "expected"),
    [
        (
            SJFAlgorithm,
            [("P1", 0, 7), ("P2", 2, 4), ("P3", 4, 1), ("P4", 5, 4)],
            None,
            (8.0, 4.0, 4.0, 1.0, 16),
        ),
        (
            SRTFAlgorithm,
            [("P1", 0, 8), ("P2", 1, 4), ("P3", 2, 9), ("P4", 3, 5)],
            None,
            (13.0, 6.5, 4.25, 1.0, 26),
        ),
        (
            PriorityAlgorithm,
            [("P1", 0, 4, 3), ("P2", 1, 2, 1), ("P3", 2, 5, 2)],
            None,
            (6.0, 2.3333, 2.3333, 1.0, 11),
        ),
        (
            RoundRobinAlgorithm,
            [("P1", 0, 5), ("P2", 1, 3), ("P3", 2, 1)],
            2,
            (6.3333, 3.3333, 1.0, 1.0, 9),
        ),
    ],
)
def test_summary_matches_manual_calculations(
    algorithm: type[BaseAlgorithm],
    specs: list[tuple],
    quantum: int | None,
    expected: tuple[float, float, float, float, int],
) -> None:
    result = run(algorithm(), specs, time_quantum=quantum)
    metrics = compute_process_metrics(result.processes)
    summary = compute_summary(metrics, result.segments)

    assert (
        summary.average_turnaround_time,
        summary.average_waiting_time,
        summary.average_response_time,
        summary.cpu_utilization,
        summary.total_time,
    ) == expected


def test_summary_utilization_with_srtf_idle_time() -> None:
    result = run(SRTFAlgorithm(), [("P1", 3, 4), ("P2", 4, 2)])
    metrics = compute_process_metrics(result.processes)
    summary = compute_summary(metrics, result.segments)

    assert summary.total_time == 9
    assert summary.total_idle_time == 3
    assert summary.cpu_utilization == 0.6667
