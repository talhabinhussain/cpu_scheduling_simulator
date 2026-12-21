from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any

IDLE_PID = "IDLE"


class SchedulingError(Exception):
    """Raised for business-rule violations that map to HTTP 400."""

    def __init__(self, message: str, code: str = "invalid_request") -> None:
        super().__init__(message)
        self.message = message
        self.code = code


@dataclass
class Process:
    pid: str
    arrival_time: int
    burst_time: int
    priority: int | None = None
    input_index: int = 0
    remaining_time: int = 0
    start_time: int | None = None
    completion_time: int | None = None

    def __post_init__(self) -> None:
        self.remaining_time = self.burst_time


@dataclass(frozen=True)
class Segment:
    pid: str
    start: int
    end: int

    @property
    def duration(self) -> int:
        return self.end - self.start


@dataclass
class Event:
    type: str
    time: int
    pid: str | None
    description: str
    details: dict[str, Any] = field(default_factory=dict)
    sequence: int = 0
    category: str = "system"


@dataclass
class SimulationOptions:
    time_quantum: int | None = None
    aging_enabled: bool = False
    aging_threshold: int = 5


@dataclass
class ScheduleResult:
    algorithm: str
    processes: list[Process]
    segments: list[Segment]
    events: list[Event]


class BaseAlgorithm(ABC):
    id: str
    name: str
    description: str
    requires_priority: bool = False
    requires_time_quantum: bool = False

    @abstractmethod
    def schedule(self, processes: list[Process], options: SimulationOptions) -> ScheduleResult:
        """Run the scheduling algorithm and return its raw result."""

    @staticmethod
    def log_arrival(process: Process, logger: Any, admitted_at: int) -> None:
        """Log a process arriving at its real arrival time, even if admitted later."""
        details: dict[str, Any] = {
            "arrival_time": process.arrival_time,
            "burst_time": process.burst_time,
            "admitted_at": admitted_at,
        }
        if process.priority is not None:
            details["priority"] = process.priority
        logger.log(
            "process_arrival",
            process.arrival_time,
            process.pid,
            f"Process {process.pid} arrived at {process.arrival_time}",
            **details,
        )

    @staticmethod
    def complete_zero_burst(processes: list[Process], logger: Any) -> None:
        """Zero-burst processes finish instantly at their arrival time."""
        for process in processes:
            if process.burst_time == 0:
                process.remaining_time = 0
                process.start_time = process.arrival_time
                process.completion_time = process.arrival_time
                BaseAlgorithm.log_arrival(process, logger, process.arrival_time)
                logger.log(
                    "process_complete",
                    process.arrival_time,
                    process.pid,
                    f"Process {process.pid} has zero burst time and completes immediately",
                    burst_time=0,
                )
