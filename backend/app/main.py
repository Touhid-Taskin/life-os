"""FastAPI application factory for LIFE OS."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import (
    actions,
    analytics,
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
from app.core.security import (
    SecurityAndRateLimitMiddleware,
    SlidingWindowRateLimiter,
)
from app.scheduler.runner import LifeOSScheduler


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    settings = get_settings()
    scheduler = LifeOSScheduler(settings)

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        scheduler.start()
        try:
            yield
        finally:
            scheduler.shutdown()

    application = FastAPI(
        title="LIFE OS API",
        version="1.0.0",
        description="Personal AI life-management backend powered by FastAPI, Supabase, and Gemini.",
        lifespan=lifespan,
    )

    rate_limiter = SlidingWindowRateLimiter(
        general_limit=settings.rate_limit_general_per_min,
        ai_limit=settings.rate_limit_ai_per_min,
    )
    application.state.rate_limiter = rate_limiter

    # Register security/rate-limit inside CORSMiddleware so 429s still receive CORS headers.
    application.add_middleware(
        SecurityAndRateLimitMiddleware,
        limiter=rate_limiter,
        enabled=settings.rate_limit_enabled,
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
    application.include_router(analytics.router, prefix="/api/v1")

    return application


app = create_app()
