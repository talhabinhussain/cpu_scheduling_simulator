from __future__ import annotations

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.algorithms.base import SchedulingError
from app.api.routes.algorithms import router as algorithms_router
from app.api.routes.simulation import router as simulation_router
from app.config import settings


def create_app() -> FastAPI:
    application = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        debug=settings.debug,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["*"],
    )

    @application.exception_handler(SchedulingError)
    async def scheduling_error_handler(_request: Request, exc: SchedulingError) -> JSONResponse:
        return JSONResponse(
            status_code=400,
            content={"detail": exc.message, "code": exc.code},
        )

    application.include_router(simulation_router, prefix="/api")
    application.include_router(algorithms_router, prefix="/api")

    return application


app = create_app()
