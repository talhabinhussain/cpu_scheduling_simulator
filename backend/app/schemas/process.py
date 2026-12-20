from __future__ import annotations

from pydantic import BaseModel, Field


class ProcessInput(BaseModel):
    pid: str = Field(min_length=1, max_length=32)
    arrival_time: int = Field(ge=0)
    burst_time: int = Field(ge=0)
    priority: int | None = None
