from __future__ import annotations

import pytest

from app.algorithms.base import BaseAlgorithm
from app.algorithms.fcfs import FCFSAlgorithm
from app.algorithms.priority import PriorityAlgorithm
from app.algorithms.round_robin import RoundRobinAlgorithm
from app.algorithms.sjf import SJFAlgorithm
from app.algorithms.srtf import SRTFAlgorithm
from tests.helpers import run

AlgorithmCase = tuple[type[BaseAlgorithm], list[tuple], int | None]

ALGORITHM_CASES: list[AlgorithmCase] = [
    (FCFSAlgorithm, [("P1", 0, 5), ("P2", 1, 3)], None),
    (SJFAlgorithm, [("P1", 0, 5), ("P2", 1, 3)], None),
    (SRTFAlgorithm, [("P1", 0, 5), ("P2", 1, 2)], None),
    (PriorityAlgorithm, [("P1", 0, 5, 2), ("P2", 1, 3, 1)], None),
    (RoundRobinAlgorithm, [("P1", 0, 5), ("P2", 1, 3)], 2),
]


@pytest.mark.parametrize(("algorithm_class", "specs", "quantum"), ALGORITHM_CASES)
def test_events_have_contiguous_sequence_and_non_decreasing_time(
    algorithm_class: type[BaseAlgorithm],
    specs: list[tuple],
    quantum: int | None,
) -> None:
    result = run(algorithm_class(), specs, time_quantum=quantum)
    events = result.events

    assert events
    assert [event.sequence for event in events] == list(range(len(events)))
    assert [event.time for event in events] == sorted(event.time for event in events)
    assert all(event.category for event in events)
    assert all(event.description for event in events)


@pytest.mark.parametrize(("algorithm_class", "specs", "quantum"), ALGORITHM_CASES)
def test_selection_events_explain_every_choice(
    algorithm_class: type[BaseAlgorithm],
    specs: list[tuple],
    quantum: int | None,
) -> None:
    result = run(algorithm_class(), specs, time_quantum=quantum)
    selections = [event for event in result.events if event.type == "process_select"]

    assert selections
    assert all("reason" in event.details for event in selections)
    assert all(event.details["reason"] for event in selections)


def test_event_categories_distinguish_event_classes() -> None:
    sjf_events = run(SJFAlgorithm(), [("P1", 0, 5), ("P2", 0, 2)]).events
    by_type = {event.type: event.category for event in sjf_events}

    assert by_type["heap_insert"] == "data_structure"
    assert by_type["heap_compare"] == "data_structure"
    assert by_type["process_select"] == "scheduling"
    assert by_type["process_execute"] == "execution"

    srtf_events = run(SRTFAlgorithm(), [("P1", 0, 7), ("P2", 2, 2)]).events
    preemptions = [event for event in srtf_events if event.type == "process_preempt"]
    assert preemptions
    assert all(event.category == "preemption" for event in preemptions)


def test_fcfs_queue_event_stream_can_be_replayed() -> None:
    result = run(FCFSAlgorithm(), [("P1", 0, 2), ("P2", 1, 3), ("P3", 5, 1)])
    queue: list[str] = []

    for event in result.events:
        if event.type == "queue_enqueue":
            assert event.pid is not None
            queue.append(event.pid)
            assert event.details["queue_size"] == len(queue)
        elif event.type == "queue_dequeue":
            assert event.pid == queue.pop(0)
            assert event.details["queue_size"] == len(queue)

    assert queue == []


def test_round_robin_queue_event_stream_can_be_replayed() -> None:
    result = run(
        RoundRobinAlgorithm(),
        [("P1", 0, 5), ("P2", 1, 3), ("P3", 2, 1)],
        time_quantum=2,
    )
    queue: list[str] = []

    for event in result.events:
        if event.type == "queue_enqueue":
            assert event.pid is not None
            queue.append(event.pid)
            assert event.details["queue_size"] == len(queue)
        elif event.type == "queue_dequeue":
            assert event.pid == queue.pop(0)
            assert event.details["queue_size"] == len(queue)

    assert queue == []


def test_sjf_heap_event_stream_can_be_replayed() -> None:
    result = run(SJFAlgorithm(), [("P1", 0, 5), ("P2", 0, 3), ("P3", 0, 1)])
    heap: list[str] = []

    for event in result.events:
        if event.type == "heap_insert":
            assert event.pid is not None
            heap.append(event.pid)
            assert event.details["heap_size"] == len(heap)
        elif event.type == "heap_extract":
            assert event.pid is not None
            assert event.pid in heap
            heap.remove(event.pid)
            assert event.details["heap_size"] == len(heap)

    assert heap == []


def test_srtf_heap_event_stream_can_be_replayed() -> None:
    result = run(SRTFAlgorithm(), [("P1", 0, 7), ("P2", 2, 2)])
    heap: list[str] = []

    for event in result.events:
        if event.type == "heap_insert":
            assert event.pid is not None
            heap.append(event.pid)
            assert event.details["heap_size"] == len(heap)
        elif event.type == "heap_extract":
            assert event.pid is not None
            assert event.pid in heap
            heap.remove(event.pid)
            assert event.details["heap_size"] == len(heap)

    assert heap == []


def test_priority_heap_rebuild_exposes_order_and_aged_keys() -> None:
    result = run(
        PriorityAlgorithm(),
        [
            ("P1", 0, 10, 0),
            ("P2", 1, 1, 5),
            ("P3", 8, 1, 4),
            ("P4", 9, 1, 3),
        ],
        aging_enabled=True,
        aging_threshold=2,
    )
    reorder_events = [event for event in result.events if event.type == "heap_reorder"]

    assert reorder_events
    for event in reorder_events:
        assert event.category == "data_structure"
        assert set(event.details["items"]) == set(event.details["aged_keys"])


def test_fcfs_enqueue_uses_actual_admission_time_not_arrival_time() -> None:
    result = run(FCFSAlgorithm(), [("P1", 0, 10), ("P2", 5, 2)])
    events = result.events

    p2_arrival = next(
        event for event in events if event.type == "process_arrival" and event.pid == "P2"
    )
    p2_enqueue = next(
        event for event in events if event.type == "queue_enqueue" and event.pid == "P2"
    )

    assert p2_arrival.time == 5
    assert p2_arrival.details["admitted_at"] == 10
    assert p2_enqueue.time == 10


def test_zero_burst_process_logs_arrival_and_completion() -> None:
    result = run(FCFSAlgorithm(), [("P1", 3, 0)])
    events = result.events

    arrivals = [event for event in events if event.type == "process_arrival"]
    completions = [event for event in events if event.type == "process_complete"]

    assert [event.time for event in arrivals] == [3]
    assert [event.time for event in completions] == [3]


def test_events_are_deterministic_for_identical_inputs() -> None:
    def snapshot(algorithm_class: type[BaseAlgorithm], specs: list[tuple], quantum: int | None):
        result = run(algorithm_class(), specs, time_quantum=quantum)
        return [
            (
                event.sequence,
                event.category,
                event.type,
                event.time,
                event.pid,
                event.description,
                event.details,
            )
            for event in result.events
        ]

    for algorithm_class, specs, quantum in ALGORITHM_CASES:
        assert snapshot(algorithm_class, specs, quantum) == snapshot(
            algorithm_class, specs, quantum
        )
