from __future__ import annotations

from app.algorithms.fcfs import FCFSAlgorithm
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
