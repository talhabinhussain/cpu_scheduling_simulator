from __future__ import annotations

from typing import Any

from app.algorithms.base import Event

DATA_STRUCTURE_EVENTS = frozenset(
    {
        "queue_enqueue",
        "queue_dequeue",
        "heap_insert",
        "heap_extract",
        "heap_compare",
        "heap_swap",
        "heapify_up_start",
        "heapify_up_complete",
        "heapify_down_start",
        "heapify_down_complete",
        "heap_build_start",
        "heap_build_complete",
        "heap_reorder",
    }
)
SCHEDULING_EVENTS = frozenset(
    {
        "process_arrival",
        "process_select",
        "context_switch",
        "cpu_idle",
    }
)
EXECUTION_EVENTS = frozenset(
    {
        "process_execute",
        "process_complete",
    }
)
PREEMPTION_EVENTS = frozenset({"process_preempt"})


def categorize_event(event_type: str) -> str:
    if event_type in DATA_STRUCTURE_EVENTS:
        return "data_structure"
    if event_type in SCHEDULING_EVENTS:
        return "scheduling"
    if event_type in EXECUTION_EVENTS:
        return "execution"
    if event_type in PREEMPTION_EVENTS:
        return "preemption"
    return "system"


class EventLogger:
    """Collects chronological, deterministic DSA events for a simulation."""

    def __init__(self) -> None:
        self._events: list[Event] = []

    def log(
        self,
        event_type: str,
        time: int,
        pid: str | None = None,
        description: str = "",
        **details: Any,
    ) -> None:
        self._events.append(
            Event(
                type=event_type,
                time=time,
                pid=pid,
                description=description,
                details=details,
                category=categorize_event(event_type),
            )
        )

    def events(self) -> list[Event]:
        indexed = list(enumerate(self._events))
        indexed.sort(key=lambda pair: (pair[1].time, pair[0]))
        ordered = [event for _, event in indexed]
        # Sequence numbers reflect chronological replay order, not log-call order.
        for sequence, event in enumerate(ordered):
            event.sequence = sequence
        return ordered

    def __len__(self) -> int:
        return len(self._events)
