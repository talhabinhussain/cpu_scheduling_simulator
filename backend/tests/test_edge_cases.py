from __future__ import annotations

import pytest

from app.algorithms.base import SchedulingError
from app.algorithms.fcfs import FCFSAlgorithm
from app.algorithms.priority import PriorityAlgorithm
from app.algorithms.round_robin import RoundRobinAlgorithm
from app.algorithms.sjf import SJFAlgorithm
from app.algorithms.srtf import SRTFAlgorithm
from app.utils.metrics import compute_process_metrics
from tests.helpers import by_pid, gantt, run

ALGORITHMS_WITH_QUANTUM = [
    (FCFSAlgorithm, None),
    (SJFAlgorithm, None),
    (SRTFAlgorithm, None),
    (PriorityAlgorithm, None),
    (RoundRobinAlgorithm, 2),
]


@pytest.mark.parametrize(("algorithm_class", "quantum"), ALGORITHMS_WITH_QUANTUM)
def test_all_zero_burst_processes_complete_instantly(
    algorithm_class: type, quantum: int | None
) -> None:
    result = run(
        algorithm_class(),
        [("P1", 0, 0, 1), ("P2", 3, 0, 2), ("P3", 7, 0, 3)],
        time_quantum=quantum,
    )
    processes = by_pid(result)

    assert gantt(result) == []
    assert [processes[pid].completion_time for pid in ("P1", "P2", "P3")] == [0, 3, 7]
    assert all(processes[pid].start_time == processes[pid].arrival_time for pid in processes)
    assert all(processes[pid].remaining_time == 0 for pid in processes)


@pytest.mark.parametrize(("algorithm_class", "quantum"), ALGORITHMS_WITH_QUANTUM)
def test_single_process_with_initial_idle(algorithm_class: type, quantum: int | None) -> None:
    result = run(algorithm_class(), [("P1", 2, 4, 1)], time_quantum=quantum)

    assert gantt(result) == [("IDLE", 0, 2), ("P1", 2, 6)]
    process = by_pid(result)["P1"]
    assert process.start_time == 2
    assert process.completion_time == 6


@pytest.mark.parametrize(("algorithm_class", "quantum"), ALGORITHMS_WITH_QUANTUM)
def test_large_idle_gap_between_arrivals(algorithm_class: type, quantum: int | None) -> None:
    result = run(
        algorithm_class(),
        [("P1", 0, 2, 1), ("P2", 100, 3, 2)],
        time_quantum=quantum,
    )

    assert gantt(result) == [("P1", 0, 2), ("IDLE", 2, 100), ("P2", 100, 103)]


@pytest.mark.parametrize(("algorithm_class", "quantum"), ALGORITHMS_WITH_QUANTUM)
def test_zero_burst_metrics_are_zero_for_all_algorithms(
    algorithm_class: type, quantum: int | None
) -> None:
    result = run(
        algorithm_class(),
        [("PZ", 2, 0, 1), ("P1", 0, 2, 1)],
        time_quantum=quantum,
    )
    metrics = {item.pid: item for item in compute_process_metrics(result.processes)}
    zero = metrics["PZ"]

    assert (
        zero.start_time,
        zero.completion_time,
        zero.turnaround_time,
        zero.waiting_time,
        zero.response_time,
    ) == (2, 2, 0, 0, 0)
    assert metrics["P1"].completion_time == 2


def test_fcfs_same_arrival_uses_input_order_after_initial_idle() -> None:
    result = run(FCFSAlgorithm(), [("P1", 5, 2), ("P2", 5, 1), ("P3", 5, 3)])

    assert gantt(result) == [
        ("IDLE", 0, 5),
        ("P1", 5, 7),
        ("P2", 7, 8),
        ("P3", 8, 11),
    ]


def test_sjf_equal_burst_times_tie_by_arrival_then_input_order() -> None:
    result = run(SJFAlgorithm(), [("P1", 0, 4), ("P2", 0, 4), ("P3", 0, 4)])

    assert gantt(result) == [("P1", 0, 4), ("P2", 4, 8), ("P3", 8, 12)]


def test_sjf_processes_arriving_during_execution_join_ready_heap() -> None:
    result = run(SJFAlgorithm(), [("P1", 0, 6), ("P2", 2, 2), ("P3", 3, 1)])

    assert gantt(result) == [("P1", 0, 6), ("P3", 6, 7), ("P2", 7, 9)]


def test_srtf_preempts_when_shorter_remaining_arrives() -> None:
    result = run(SRTFAlgorithm(), [("P1", 0, 5), ("P2", 2, 1)])

    assert gantt(result) == [("P1", 0, 2), ("P2", 2, 3), ("P1", 3, 6)]
    preempt = next(event for event in result.events if event.type == "process_preempt")
    assert preempt.details["current_remaining"] == 3
    assert preempt.details["candidate_remaining"] == 1
    assert preempt.details["reason"]


def test_srtf_equal_remaining_keeps_current_running() -> None:
    result = run(SRTFAlgorithm(), [("P1", 0, 4), ("P2", 2, 2)])

    assert gantt(result) == [("P1", 0, 4), ("P2", 4, 6)]
    assert not any(event.type == "process_preempt" for event in result.events)


def test_srtf_does_not_preempt_for_longer_remaining_process() -> None:
    result = run(SRTFAlgorithm(), [("P1", 0, 3), ("P2", 1, 5)])

    assert gantt(result) == [("P1", 0, 3), ("P2", 3, 8)]
    assert not any(event.type == "process_preempt" for event in result.events)


def test_priority_equal_priorities_tie_by_arrival_then_input_order() -> None:
    result = run(
        PriorityAlgorithm(),
        [("P1", 0, 2, 3), ("P2", 1, 2, 3), ("P3", 2, 2, 3)],
    )

    assert gantt(result) == [("P1", 0, 2), ("P2", 2, 4), ("P3", 4, 6)]


def test_priority_aging_reorders_multiple_waiting_processes() -> None:
    specs = [("P1", 0, 10, 0), ("P2", 1, 1, 5), ("P3", 8, 1, 4), ("P4", 9, 1, 3)]
    plain = run(PriorityAlgorithm(), specs, aging_enabled=False)
    aged = run(PriorityAlgorithm(), specs, aging_enabled=True, aging_threshold=2)

    assert gantt(plain) == [
        ("P1", 0, 10),
        ("P4", 10, 11),
        ("P3", 11, 12),
        ("P2", 12, 13),
    ]
    assert gantt(aged) == [
        ("P1", 0, 10),
        ("P2", 10, 11),
        ("P4", 11, 12),
        ("P3", 12, 13),
    ]

    metrics = {item.pid: item for item in compute_process_metrics(aged.processes)}
    assert (metrics["P2"].start_time, metrics["P2"].waiting_time) == (10, 9)
    assert (metrics["P4"].completion_time, metrics["P4"].waiting_time) == (12, 2)


def test_priority_aging_rejects_non_positive_threshold() -> None:
    with pytest.raises(SchedulingError):
        run(
            PriorityAlgorithm(),
            [("P1", 0, 2, 1)],
            aging_enabled=True,
            aging_threshold=0,
        )


def test_round_robin_very_large_quantum_runs_each_process_once() -> None:
    result = run(
        RoundRobinAlgorithm(),
        [("P1", 0, 2), ("P2", 1, 3), ("P3", 2, 1)],
        time_quantum=100,
    )

    assert gantt(result) == [("P1", 0, 2), ("P2", 2, 5), ("P3", 5, 6)]


def test_round_robin_boundary_arrivals_are_admitted_before_requeue() -> None:
    result = run(
        RoundRobinAlgorithm(),
        [("P1", 0, 4), ("P2", 2, 1), ("P3", 2, 1)],
        time_quantum=2,
    )

    assert gantt(result) == [
        ("P1", 0, 2),
        ("P2", 2, 3),
        ("P3", 3, 4),
        ("P1", 4, 6),
    ]


def test_round_robin_shared_arrival_time_three_processes() -> None:
    result = run(
        RoundRobinAlgorithm(),
        [("P1", 0, 3), ("P2", 0, 3), ("P3", 0, 3)],
        time_quantum=2,
    )

    assert gantt(result) == [
        ("P1", 0, 2),
        ("P2", 2, 4),
        ("P3", 4, 6),
        ("P1", 6, 7),
        ("P2", 7, 8),
        ("P3", 8, 9),
    ]


def test_round_robin_small_quantum_one_requeues_fairly() -> None:
    result = run(
        RoundRobinAlgorithm(),
        [("P1", 0, 3), ("P2", 0, 2), ("P3", 0, 1)],
        time_quantum=1,
    )

    assert gantt(result) == [
        ("P1", 0, 1),
        ("P2", 1, 2),
        ("P3", 2, 3),
        ("P1", 3, 4),
        ("P2", 4, 5),
        ("P1", 5, 6),
    ]
