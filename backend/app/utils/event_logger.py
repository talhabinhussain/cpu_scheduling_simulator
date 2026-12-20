from __future__ import annotations

from typing import Any

from app.algorithms.base import Event


class EventLogger:
    """Collects chronological, deterministic DSA events for a simulation."""

    def __init__(self) -> None:
        self._events: list[Event] = []
        self._sequence = 0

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
            )
        )
        self._sequence += 1

    def events(self) -> list[Event]:
        indexed = list(enumerate(self._events))
        indexed.sort(key=lambda pair: (pair[1].time, pair[0]))
        return [event for _, event in indexed]

    def __len__(self) -> int:
        return len(self._events)
