"""Tests for Supabase JWT authentication (HS256 and RS256 JWKS)."""

from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import patch
from uuid import uuid4

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.main import app

TEST_JWT_SECRET = "super-secret-test-jwt-signing-key-32-bytes"


def _make_hs256_token(
    sub: str,
    *,
    exp_delta: timedelta = timedelta(minutes=15),
    email: str = "student@example.com",
) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": sub,
        "email": email,
        "role": "authenticated",
        "aud": "authenticated",
        "iat": now,
        "exp": now + exp_delta,
    }
    return jwt.encode(payload, TEST_JWT_SECRET, algorithm="HS256")


def test_missing_authorization_header_returns_401() -> None:
    """Protected routes reject unauthenticated requests with 401."""
    client = TestClient(app)
    response = client.get("/api/v1/me")
    assert response.status_code == 401
    assert response.headers.get("www-authenticate") == "Bearer"


def test_invalid_token_returns_401() -> None:
    """Malformed tokens are rejected with 401."""
    app.dependency_overrides[get_settings] = lambda: Settings(
        supabase_jwt_secret=TEST_JWT_SECRET
    )
    try:
        client = TestClient(app)
        response = client.get(
            "/api/v1/me",
            headers={"Authorization": "Bearer not.a.valid.jwt"},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 401


def test_expired_hs256_token_returns_401() -> None:
    """Expired JWTs are rejected with a clear Token has expired error."""
    user_id = str(uuid4())
    token = _make_hs256_token(user_id, exp_delta=timedelta(minutes=-5))

    app.dependency_overrides[get_settings] = lambda: Settings(
        supabase_jwt_secret=TEST_JWT_SECRET
    )
    try:
        client = TestClient(app)
        response = client.get(
            "/api/v1/me",
            headers={"Authorization": f"Bearer {token}"},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 401
    assert response.json()["detail"] == "Token has expired"


def test_alg_none_token_is_rejected_with_401() -> None:
    """Unsigned alg=none tokens must never be accepted."""
    user_id = str(uuid4())
    token = jwt.encode(
        {"sub": user_id, "aud": "authenticated"},
        key="",
        algorithm="none",
    )

    app.dependency_overrides[get_settings] = lambda: Settings(
        supabase_jwt_secret=TEST_JWT_SECRET
    )
    try:
        client = TestClient(app)
        response = client.get(
            "/api/v1/me",
            headers={"Authorization": f"Bearer {token}"},
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 401


def test_valid_hs256_token_authenticates_user() -> None:
    """Valid HS256 JWT extracts user_id and email via verify_supabase_jwt."""
    from app.core.auth import verify_supabase_jwt

    user_id = uuid4()
    token = _make_hs256_token(str(user_id), email="learner@lifeos.dev")
    settings = Settings(supabase_jwt_secret=TEST_JWT_SECRET)

    user = verify_supabase_jwt(token, settings)
    assert user.user_id == user_id
    assert user.email == "learner@lifeos.dev"
    assert user.role == "authenticated"


def test_valid_rs256_jwks_token_authenticates_user() -> None:
    """Valid RS256 JWT verifies against the mocked Supabase JWKS endpoint."""
    from app.core.auth import verify_supabase_jwt

    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public_key = private_key.public_key()
    user_id = uuid4()
    now = datetime.now(timezone.utc)
    token = jwt.encode(
        {
            "sub": str(user_id),
            "email": "jwks@lifeos.dev",
            "role": "authenticated",
            "aud": "authenticated",
            "iat": now,
            "exp": now + timedelta(minutes=15),
        },
        private_key,
        algorithm="RS256",
        headers={"kid": "test-key-1"},
    )

    fake_jwks_client = SimpleNamespace(
        get_signing_key_from_jwt=lambda _tok: SimpleNamespace(key=public_key)
    )
    settings = Settings(supabase_url="https://example.supabase.co")

    with patch("app.core.auth._get_jwks_client", return_value=fake_jwks_client):
        user = verify_supabase_jwt(token, settings)

    assert user.user_id == user_id
    assert user.email == "jwks@lifeos.dev"
