"""Translate PostgREST / PostgreSQL errors into clean HTTP exceptions."""

from typing import NoReturn

from fastapi import HTTPException, status
from postgrest.exceptions import APIError


def raise_http_for_postgrest_error(exc: APIError) -> NoReturn:
    """Map known PostgreSQL SQLSTATE codes to user-safe HTTP responses."""
    code = getattr(exc, "code", None)
    if code == "23503":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Referenced record does not exist.",
        ) from exc
    if code == "23505":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A conflicting record already exists.",
        ) from exc
    if code == "22P02":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid identifier or parameter format.",
        ) from exc

    raise HTTPException(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        detail="Database operation failed.",
    ) from exc
