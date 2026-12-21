from __future__ import annotations

from collections.abc import Callable
from typing import Any

import pytest

from app.structures.min_heap import MinHeap

HeapEvent = tuple[str, str | None, str, dict[str, Any]]
HeapEventCallback = Callable[[str, str | None, str, dict[str, Any]], None]


def collect_events() -> tuple[list[HeapEvent], HeapEventCallback]:
    events: list[HeapEvent] = []

    def on_event(
        event_type: str, pid: str | None, description: str, details: dict[str, Any]
    ) -> None:
        events.append((event_type, pid, description, details))

    return events, on_event


def test_insert_logs_heapify_up_compare_and_swap() -> None:
    events, on_event = collect_events()
    heap: MinHeap[int] = MinHeap(on_event=on_event, label=str)

    heap.insert(5)
    heap.insert(3)

    assert [event[0] for event in events] == [
        "heap_insert",
        "heapify_up_start",
        "heapify_up_complete",
        "heap_insert",
        "heapify_up_start",
        "heap_compare",
        "heap_swap",
        "heapify_up_complete",
    ]

    compare = next(event for event in events if event[0] == "heap_compare")
    assert compare[1] == "3"
    assert compare[3]["child_index"] == 1
    assert compare[3]["parent_index"] == 0
    assert compare[3]["child_key"] == 3
    assert compare[3]["parent_key"] == 5
    assert compare[3]["winner"] == "child"
    assert compare[3]["operation"] == "heapify_up"

    swap = next(event for event in events if event[0] == "heap_swap")
    assert swap[3]["first_index"] == 1
    assert swap[3]["second_index"] == 0
    assert swap[3]["first_pid"] == "3"
    assert swap[3]["second_pid"] == "5"
    assert swap[3]["operation"] == "heapify_up"


def test_insert_logs_parent_winner_when_no_swap_needed() -> None:
    events, on_event = collect_events()
    heap: MinHeap[int] = MinHeap(on_event=on_event, label=str)

    heap.insert(5)
    heap.insert(7)

    compare = next(event for event in events if event[0] == "heap_compare")
    assert compare[3]["winner"] == "parent"
    assert not any(event[0] == "heap_swap" for event in events)
    complete = next(event for event in events if event[0] == "heapify_up_complete")
    assert complete[3]["swaps"] == 0


def test_extract_logs_heapify_down_and_child_comparisons() -> None:
    events, on_event = collect_events()
    heap: MinHeap[int] = MinHeap(on_event=on_event, label=str)
    for value in [5, 3, 8, 1]:
        heap.insert(value)
    events.clear()

    assert heap.extract_min() == 1

    types = [event[0] for event in events]
    assert types[0] == "heap_extract"
    assert "heapify_down_start" in types
    assert "heap_compare" in types
    assert "heap_swap" in types
    assert types[-1] == "heapify_down_complete"

    down_compare = next(
        event
        for event in events
        if event[0] == "heap_compare" and event[3]["operation"] == "heapify_down"
    )
    assert down_compare[3]["parent_key"] == 5
    assert down_compare[3]["child_key"] == 3
    assert down_compare[3]["winner"] == "child"

    down_swap = next(
        event
        for event in events
        if event[0] == "heap_swap" and event[3]["operation"] == "heapify_down"
    )
    assert down_swap[3]["first_index"] == 0
    assert down_swap[3]["second_index"] == 1


def test_extract_single_element_skips_heapify_down() -> None:
    events, on_event = collect_events()
    heap: MinHeap[int] = MinHeap(on_event=on_event, label=str)
    heap.insert(10)
    events.clear()

    assert heap.extract_min() == 10
    assert [event[0] for event in events] == ["heap_extract"]


def test_extract_empty_heap_raises_without_events() -> None:
    events, on_event = collect_events()
    heap: MinHeap[int] = MinHeap(on_event=on_event)

    with pytest.raises(IndexError):
        heap.extract_min()
    assert events == []


def test_build_logs_build_and_heapify_down_events() -> None:
    events, on_event = collect_events()
    heap: MinHeap[int] = MinHeap(on_event=on_event, label=str)

    heap.build([9, 4, 7, 1, 8, 2, 6])

    types = [event[0] for event in events]
    assert types[0] == "heap_build_start"
    assert types[-1] == "heap_build_complete"
    assert "heapify_down_start" in types
    assert "heapify_down_complete" in types
    assert heap.peek_min() == 1
    assert heap.size() == 7
    assert [heap.extract_min() for _ in range(7)] == [1, 2, 4, 6, 7, 8, 9]


def test_build_empty_and_single_logs_build_boundaries() -> None:
    events, on_event = collect_events()
    heap: MinHeap[int] = MinHeap(on_event=on_event, label=str)

    heap.build([])
    assert [event[0] for event in events] == ["heap_build_start", "heap_build_complete"]
    assert events[-1][3]["root_key"] is None

    events.clear()
    heap.build([42])
    assert [event[0] for event in events] == ["heap_build_start", "heap_build_complete"]
    assert events[-1][3]["root_key"] == 42
    assert heap.peek_min() == 42


def test_peek_does_not_emit_events() -> None:
    events, on_event = collect_events()
    heap: MinHeap[int] = MinHeap(on_event=on_event, label=str)
    heap.insert(4)
    events.clear()

    assert heap.peek_min() == 4
    assert events == []


def test_heap_order_unchanged_with_instrumentation() -> None:
    events, on_event = collect_events()
    heap: MinHeap[int] = MinHeap(on_event=on_event, label=str)
    values = [5, 3, 8, 1, 9, 2, 7]

    for value in values:
        heap.insert(value)

    assert [heap.extract_min() for _ in values] == [1, 2, 3, 5, 7, 8, 9]
    assert events


def test_heap_without_callback_remains_functional() -> None:
    heap: MinHeap[int] = MinHeap()
    for value in [5, 3, 8, 1]:
        heap.insert(value)
    assert [heap.extract_min() for _ in range(4)] == [1, 3, 5, 8]
