"""Application settings loaded from environment variables and backend/.env."""

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed runtime configuration for the LIFE OS backend."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    supabase_jwt_secret: str = ""

    gemini_api_key: str = ""
    gemini_flash_model: str = "gemini-2.5-flash"
    gemini_pro_model: str = "gemini-2.5-pro"

    frontend_url: str = "http://localhost:3000"
    environment: str = "development"

    rate_limit_enabled: bool = True
    rate_limit_general_per_min: int = 120
    rate_limit_ai_per_min: int = 20

    @property
    def is_supabase_configured(self) -> bool:
        """Return True when public Supabase URL and anon key are configured."""
        return bool(self.supabase_url.strip() and self.supabase_anon_key.strip())

    @property
    def is_gemini_configured(self) -> bool:
        """Return True when a Gemini API key is configured."""
        return bool(self.gemini_api_key.strip())

    @property
    def cors_origins(self) -> list[str]:
        """Parse comma-separated allowed frontend origins for CORS."""
        return [
            origin.strip()
            for origin in self.frontend_url.split(",")
            if origin.strip()
        ]


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance so .env is parsed once per process."""
    return Settings()
