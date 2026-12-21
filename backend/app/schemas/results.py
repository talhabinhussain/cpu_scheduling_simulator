from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: str
    app: str
    version: str


class AlgorithmInfo(BaseModel):
    id: str
    name: str
    description: str
    requires_priority: bool
    requires_time_quantum: bool
    parameters: list[str]


class GanttSegment(BaseModel):
    pid: str
    start: int
    end: int
    duration: int


class ProcessMetricsResponse(BaseModel):
    pid: str
    arrival_time: int
    burst_time: int
    priority: int | None
    start_time: int
    completion_time: int
    turnaround_time: int
    waiting_time: int
    response_time: int


class AverageMetricsResponse(BaseModel):
    average_turnaround_time: float
    average_waiting_time: float
    average_response_time: float
    cpu_utilization: float


class EventResponse(BaseModel):
    sequence: int
    category: str
    type: str
    time: int
    pid: str | None
    description: str
    details: dict[str, Any] = Field(default_factory=dict)


class SimulationSummary(BaseModel):
    process_count: int
    total_burst_time: int
    total_time: int
    total_idle_time: int
    context_switches: int


class SimulationResponse(BaseModel):
    algorithm: AlgorithmInfo
    gantt: list[GanttSegment]
    processes: list[ProcessMetricsResponse]
    averages: AverageMetricsResponse
    total_idle_time: int
    events: list[EventResponse]
    summary: SimulationSummary
