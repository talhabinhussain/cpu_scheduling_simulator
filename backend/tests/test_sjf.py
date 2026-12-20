from __future__ import annotations

from app.algorithms.sjf import SJFAlgorithm
from tests.helpers import by_pid, gantt, run


def test_sjf_normal() -> None:
    result = run(
        SJFAlgorithm(),
        [("P1", 0, 7), ("P2", 2, 4), ("P3", 4, 1), ("P4", 5, 4)],
    )
    assert gantt(result) == [
        ("P1", 0, 7),
        ("P3", 7, 8),
        ("P2", 8, 12),
        ("P4", 12, 16),
    ]
    processes = by_pid(result)
    assert processes["P1"].completion_time == 7
    assert processes["P3"].completion_time == 8
    assert processes["P2"].completion_time == 12
    assert processes["P4"].completion_time == 16


def test_sjf_equal_burst_uses_arrival_then_input_order() -> None:
    result = run(
        SJFAlgorithm(),
        [("P1", 0, 5), ("P2", 0, 3), ("P3", 1, 3)],
    )
    assert gantt(result) == [("P2", 0, 3), ("P3", 3, 6), ("P1", 6, 11)]


def test_sjf_equal_burst_equal_arrival_input_order() -> None:
    result = run(
        SJFAlgorithm(),
        [("P1", 0, 2), ("P2", 0, 2), ("P3", 0, 2)],
    )
    assert gantt(result) == [("P1", 0, 2), ("P2", 2, 4), ("P3", 4, 6)]


def test_sjf_idle_before_first_arrival() -> None:
    result = run(SJFAlgorithm(), [("P1", 2, 4), ("P2", 3, 1)])
    assert gantt(result) == [("IDLE", 0, 2), ("P1", 2, 6), ("P2", 6, 7)]


def test_sjf_idle_between_processes() -> None:
    result = run(SJFAlgorithm(), [("P1", 0, 2), ("P2", 5, 1)])
    assert gantt(result) == [("P1", 0, 2), ("IDLE", 2, 5), ("P2", 5, 6)]


def test_sjf_single_process() -> None:
    result = run(SJFAlgorithm(), [("P1", 0, 3)])
    assert gantt(result) == [("P1", 0, 3)]


def test_sjf_zero_burst() -> None:
    result = run(SJFAlgorithm(), [("P1", 0, 0), ("P2", 1, 3), ("P3", 1, 0)])
    assert gantt(result) == [("IDLE", 0, 1), ("P2", 1, 4)]
    processes = by_pid(result)
    assert processes["P1"].completion_time == 0
    assert processes["P3"].completion_time == 1


def test_sjf_logs_heap_events() -> None:
    result = run(SJFAlgorithm(), [("P1", 0, 4), ("P2", 1, 2)])
    event_types = [event.type for event in result.events]
    assert "heap_insert" in event_types
    assert "heap_extract" in event_types
