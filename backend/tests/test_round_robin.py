from __future__ import annotations

import pytest

from app.algorithms.base import SchedulingError
from app.algorithms.round_robin import RoundRobinAlgorithm
from tests.helpers import by_pid, gantt, run


def test_round_robin_classic() -> None:
    result = run(
        RoundRobinAlgorithm(),
        [("P1", 0, 5), ("P2", 1, 3), ("P3", 2, 1)],
        time_quantum=2,
    )
    assert gantt(result) == [
        ("P1", 0, 2),
        ("P2", 2, 4),
        ("P3", 4, 5),
        ("P1", 5, 7),
        ("P2", 7, 8),
        ("P1", 8, 9),
    ]
    processes = by_pid(result)
    assert processes["P1"].completion_time == 9
    assert processes["P2"].completion_time == 8
    assert processes["P3"].completion_time == 5


def test_round_robin_quantum_one() -> None:
    result = run(
        RoundRobinAlgorithm(),
        [("P1", 0, 3), ("P2", 0, 2)],
        time_quantum=1,
    )
    assert gantt(result) == [
        ("P1", 0, 1),
        ("P2", 1, 2),
        ("P1", 2, 3),
        ("P2", 3, 4),
        ("P1", 4, 5),
    ]


def test_round_robin_admits_new_arrivals_before_requeue() -> None:
    result = run(
        RoundRobinAlgorithm(),
        [("P1", 0, 3), ("P2", 2, 1)],
        time_quantum=2,
    )
    assert gantt(result) == [("P1", 0, 2), ("P2", 2, 3), ("P1", 3, 4)]


def test_round_robin_idle_before_first_arrival() -> None:
    result = run(
        RoundRobinAlgorithm(),
        [("P1", 3, 2), ("P2", 4, 1)],
        time_quantum=1,
    )
    assert gantt(result) == [("IDLE", 0, 3), ("P1", 3, 4), ("P2", 4, 5), ("P1", 5, 6)]


def test_round_robin_single_process() -> None:
    result = run(RoundRobinAlgorithm(), [("P1", 0, 5)], time_quantum=2)
    assert gantt(result) == [("P1", 0, 5)]


def test_round_robin_zero_burst() -> None:
    result = run(
        RoundRobinAlgorithm(),
        [("P1", 0, 0), ("P2", 0, 2)],
        time_quantum=1,
    )
    assert gantt(result) == [("P2", 0, 2)]
    assert by_pid(result)["P1"].completion_time == 0


def test_round_robin_quantum_larger_than_bursts() -> None:
    result = run(
        RoundRobinAlgorithm(),
        [("P1", 0, 2), ("P2", 0, 3)],
        time_quantum=10,
    )
    assert gantt(result) == [("P1", 0, 2), ("P2", 2, 5)]


def test_round_robin_requires_positive_quantum() -> None:
    algorithm = RoundRobinAlgorithm()
    with pytest.raises(SchedulingError):
        run(algorithm, [("P1", 0, 2)], time_quantum=None)
    with pytest.raises(SchedulingError):
        run(algorithm, [("P1", 0, 2)], time_quantum=0)


def test_round_robin_logs_queue_and_context_switch_events() -> None:
    result = run(
        RoundRobinAlgorithm(),
        [("P1", 0, 3), ("P2", 0, 2)],
        time_quantum=1,
    )
    event_types = [event.type for event in result.events]
    assert "queue_enqueue" in event_types
    assert "queue_dequeue" in event_types
    assert "context_switch" in event_types
