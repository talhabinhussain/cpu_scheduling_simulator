from __future__ import annotations

from pydantic import BaseModel, Field, field_validator

from app.schemas.process import ProcessInput


class AgingConfig(BaseModel):
    enabled: bool = False
    threshold: int = Field(default=5, ge=1)


class SimulationRequest(BaseModel):
    algorithm: str = Field(min_length=1)
    processes: list[ProcessInput] = Field(min_length=1)
    time_quantum: int | None = Field(default=None, ge=1)
    aging: AgingConfig | None = None

    @field_validator("processes")
    @classmethod
    def reject_duplicate_pids(cls, processes: list[ProcessInput]) -> list[ProcessInput]:
        seen: set[str] = set()
        duplicates: list[str] = []
        for process in processes:
            if process.pid in seen:
                duplicates.append(process.pid)
            seen.add(process.pid)
        if duplicates:
            raise ValueError(f"Duplicate process IDs are not allowed: {', '.join(duplicates)}")
        return processes
