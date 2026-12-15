"""Tests for the /health endpoint."""

from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.main import app


def test_health_returns_readiness_without_leaking_secrets() -> None:
    """GET /health returns 200 and boolean readiness flags only."""
    app.dependency_overrides[get_settings] = lambda: Settings(
        supabase_url="https://example.supabase.co",
        supabase_anon_key="anon-secret-key",
        gemini_api_key="gemini-secret-key",
        environment="test",
    )
    try:
        client = TestClient(app)
        response = client.get("/health")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    body = response.json()
    assert body == {
        "status": "ok",
        "environment": "test",
        "supabase_configured": True,
        "gemini_configured": True,
    }
    assert "anon-secret-key" not in response.text
    assert "gemini-secret-key" not in response.text
