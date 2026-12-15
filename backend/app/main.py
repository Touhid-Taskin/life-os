"""FastAPI application factory for LIFE OS."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import (
    actions,
    chat,
    dashboard,
    focus,
    goals,
    habits,
    health,
    memories,
    plans,
    profile,
    projects,
    reflections,
    tasks,
)
from app.core.config import get_settings


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    settings = get_settings()

    application = FastAPI(
        title="LIFE OS API",
        version="0.3.0",
        description="Personal AI life-management backend powered by FastAPI, Supabase, and Gemini.",
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    application.include_router(health.router)
    application.include_router(profile.router, prefix="/api/v1")
    application.include_router(goals.router, prefix="/api/v1")
    application.include_router(projects.router, prefix="/api/v1")
    application.include_router(tasks.router, prefix="/api/v1")
    application.include_router(dashboard.router, prefix="/api/v1")
    application.include_router(plans.router, prefix="/api/v1")
    application.include_router(chat.router, prefix="/api/v1")
    application.include_router(actions.router, prefix="/api/v1")
    application.include_router(focus.router, prefix="/api/v1")
    application.include_router(habits.router, prefix="/api/v1")
    application.include_router(reflections.router, prefix="/api/v1")
    application.include_router(memories.router, prefix="/api/v1")

    return application


app = create_app()
