from __future__ import annotations

from app.algorithms.base import BaseAlgorithm, SchedulingError
from app.algorithms.fcfs import FCFSAlgorithm
from app.algorithms.priority import PriorityAlgorithm
from app.algorithms.round_robin import RoundRobinAlgorithm
from app.algorithms.sjf import SJFAlgorithm
from app.algorithms.srtf import SRTFAlgorithm

ALGORITHM_CLASSES: dict[str, type[BaseAlgorithm]] = {
    algorithm.id: algorithm
    for algorithm in (
        FCFSAlgorithm,
        SJFAlgorithm,
        SRTFAlgorithm,
        PriorityAlgorithm,
        RoundRobinAlgorithm,
    )
}


def get_algorithm(algorithm_id: str) -> BaseAlgorithm:
    algorithm_class = ALGORITHM_CLASSES.get(algorithm_id)
    if algorithm_class is None:
        raise SchedulingError(
            f"Unknown algorithm '{algorithm_id}'. "
            f"Available algorithms: {', '.join(ALGORITHM_CLASSES)}",
            code="unknown_algorithm",
        )
    return algorithm_class()


__all__ = [
    "ALGORITHM_CLASSES",
    "BaseAlgorithm",
    "SchedulingError",
    "get_algorithm",
]
