from __future__ import annotations

from app.algorithms.priority import PriorityAlgorithm
from tests.helpers import by_pid, gantt, run


def test_priority_normal_lower_number_wins() -> None:
    result = run(
        PriorityAlgorithm(),
        [("P1", 0, 4, 3), ("P2", 1, 2, 1), ("P3", 2, 5, 2)],
    )
    assert gantt(result) == [("P1", 0, 4), ("P2", 4, 6), ("P3", 6, 11)]
    processes = by_pid(result)
    assert processes["P1"].completion_time == 4
    assert processes["P2"].completion_time == 6
    assert processes["P3"].completion_time == 11


def test_priority_equal_uses_arrival_then_input_order() -> None:
    result = run(
        PriorityAlgorithm(),
        [("P1", 0, 2, 2), ("P2", 0, 2, 2), ("P3", 1, 2, 2)],
    )
    assert gantt(result) == [("P1", 0, 2), ("P2", 2, 4), ("P3", 4, 6)]


def test_priority_equal_priority_different_arrival() -> None:
    result = run(
        PriorityAlgorithm(),
        [("P1", 0, 5, 1), ("P2", 1, 1, 1), ("P3", 1, 3, 1)],
    )
    assert gantt(result) == [("P1", 0, 5), ("P2", 5, 6), ("P3", 6, 9)]


def test_priority_idle_periods() -> None:
    result = run(PriorityAlgorithm(), [("P1", 3, 2, 2), ("P2", 6, 1, 1)])
    assert gantt(result) == [("IDLE", 0, 3), ("P1", 3, 5), ("IDLE", 5, 6), ("P2", 6, 7)]


def test_priority_single_process() -> None:
    result = run(PriorityAlgorithm(), [("P1", 0, 3, 5)])
    assert gantt(result) == [("P1", 0, 3)]


def test_priority_zero_burst() -> None:
    result = run(PriorityAlgorithm(), [("P1", 0, 0, 1), ("P2", 1, 2, 2)])
    assert gantt(result) == [("IDLE", 0, 1), ("P2", 1, 3)]
    assert by_pid(result)["P1"].completion_time == 0


def test_priority_aging_disabled_keeps_original_order() -> None:
    result = run(
        PriorityAlgorithm(),
        [("P1", 0, 10, 0), ("P2", 1, 1, 5), ("P3", 9, 1, 4)],
        aging_enabled=False,
    )
    assert gantt(result) == [("P1", 0, 10), ("P3", 10, 11), ("P2", 11, 12)]


def test_priority_aging_promotes_long_waiting_process() -> None:
    result = run(
        PriorityAlgorithm(),
        [("P1", 0, 10, 0), ("P2", 1, 1, 5), ("P3", 9, 1, 4)],
        aging_enabled=True,
        aging_threshold=2,
    )
    assert gantt(result) == [("P1", 0, 10), ("P2", 10, 11), ("P3", 11, 12)]
    assert any(event.type == "heap_reorder" for event in result.events)
