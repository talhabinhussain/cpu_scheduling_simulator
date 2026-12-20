from __future__ import annotations

from fastapi import APIRouter

from app.config import settings
from app.schemas.results import HealthResponse, SimulationResponse
from app.schemas.simulation import SimulationRequest
from app.services.simulation_service import simulate

router = APIRouter(tags=["simulation"])


@router.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        app=settings.app_name,
        version=settings.app_version,
    )


@router.post("/simulate", response_model=SimulationResponse)
def run_simulation(request: SimulationRequest) -> SimulationResponse:
    return simulate(request)
