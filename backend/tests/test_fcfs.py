from __future__ import annotations

from app.algorithms.fcfs import FCFSAlgorithm
from tests.helpers import by_pid, gantt, run


def test_fcfs_normal() -> None:
    result = run(FCFSAlgorithm(), [("P1", 0, 5), ("P2", 1, 3)])
    assert gantt(result) == [("P1", 0, 5), ("P2", 5, 8)]
    processes = by_pid(result)
    assert processes["P1"].completion_time == 5
    assert processes["P1"].start_time == 0
    assert processes["P2"].completion_time == 8
    assert processes["P2"].start_time == 5


def test_fcfs_equal_arrival_uses_input_order() -> None:
    result = run(FCFSAlgorithm(), [("P1", 0, 5), ("P2", 0, 3), ("P3", 0, 1)])
    assert gantt(result) == [("P1", 0, 5), ("P2", 5, 8), ("P3", 8, 9)]


def test_fcfs_idle_before_first_arrival() -> None:
    result = run(FCFSAlgorithm(), [("P1", 3, 2), ("P2", 5, 1)])
    assert gantt(result) == [("IDLE", 0, 3), ("P1", 3, 5), ("P2", 5, 6)]


def test_fcfs_idle_between_processes() -> None:
    result = run(FCFSAlgorithm(), [("P1", 0, 2), ("P2", 4, 1)])
    assert gantt(result) == [("P1", 0, 2), ("IDLE", 2, 4), ("P2", 4, 5)]


def test_fcfs_single_process() -> None:
    result = run(FCFSAlgorithm(), [("P1", 2, 4)])
    assert gantt(result) == [("IDLE", 0, 2), ("P1", 2, 6)]
    assert by_pid(result)["P1"].completion_time == 6


def test_fcfs_zero_burst() -> None:
    result = run(FCFSAlgorithm(), [("P1", 0, 0), ("P2", 0, 3)])
    assert gantt(result) == [("P2", 0, 3)]
    p1 = by_pid(result)["P1"]
    assert p1.completion_time == 0
    assert p1.start_time == 0


def test_fcfs_all_zero_burst() -> None:
    result = run(FCFSAlgorithm(), [("P1", 1, 0), ("P2", 2, 0)])
    assert gantt(result) == []
    assert by_pid(result)["P1"].completion_time == 1
    assert by_pid(result)["P2"].completion_time == 2


def test_fcfs_logs_events() -> None:
    result = run(FCFSAlgorithm(), [("P1", 0, 2), ("P2", 2, 1)])
    event_types = [event.type for event in result.events]
    assert "queue_enqueue" in event_types
    assert "queue_dequeue" in event_types
    assert "process_execute" in event_types
    assert "process_complete" in event_types
