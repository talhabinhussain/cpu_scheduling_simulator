from __future__ import annotations

from fastapi import APIRouter

from app.schemas.results import AlgorithmInfo
from app.services.simulation_service import list_algorithms

router = APIRouter(tags=["algorithms"])


@router.get("/algorithms", response_model=list[AlgorithmInfo])
def get_algorithms() -> list[AlgorithmInfo]:
    return list_algorithms()
