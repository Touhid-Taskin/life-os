"""Health check endpoint."""

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.schemas.common import HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
def health_check(settings: Settings = Depends(get_settings)) -> HealthResponse:
    """Return service status and non-sensitive configuration readiness."""
    return HealthResponse(
        status="ok",
        environment=settings.environment,
        supabase_configured=settings.is_supabase_configured,
        gemini_configured=settings.is_gemini_configured,
    )
