"""Supabase client factories separating user-scoped (RLS) and service-role access."""

from fastapi import Depends, HTTPException, status
from supabase import Client, ClientOptions, create_client

from app.core.auth import AuthenticatedUser, get_current_user
from app.core.config import Settings, get_settings


def get_user_supabase_client(access_token: str, settings: Settings) -> Client:
    """Create a Supabase client scoped to the user's JWT so PostgreSQL RLS is enforced."""
    if not settings.is_supabase_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase is not configured on the backend.",
        )

    client = create_client(
        settings.supabase_url,
        settings.supabase_anon_key,
        options=ClientOptions(
            auto_refresh_token=False,
            persist_session=False,
        ),
    )
    client.postgrest.auth(access_token)
    return client


def get_user_db(
    current_user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> Client:
    """FastAPI dependency providing an RLS-enforced Supabase client for the active user."""
    return get_user_supabase_client(current_user.access_token, settings)


def get_service_supabase_client(settings: Settings) -> Client:
    """Create a privileged service-role Supabase client.

    SECURITY: Use ONLY inside background scheduler jobs (APScheduler) where no
    user JWT exists, and always filter queries explicitly by user_id.
    """
    if not settings.supabase_url.strip() or not settings.supabase_service_role_key.strip():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase service-role credentials are not configured.",
        )

    return create_client(
        settings.supabase_url,
        settings.supabase_service_role_key,
        options=ClientOptions(
            auto_refresh_token=False,
            persist_session=False,
        ),
    )
