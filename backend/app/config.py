"""Application settings, loaded from environment variables or a .env file."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """One flat object for every environment variable the backend reads."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    supabase_url: str = ""
    # Supports both legacy service_role key (eyJ...) and new Secret Key (sb_secret_...)
    supabase_service_role_key: str = ""
    supabase_secret_key: str = ""

    def model_post_init(self, __context) -> None:
        if self.max_concurrent_runs < 1:
            raise ValueError("MAX_CONCURRENT_RUNS must be at least 1.")
        if not self.supabase_service_role_key and self.supabase_secret_key:
            self.supabase_service_role_key = self.supabase_secret_key
        if self.repository != "memory":
            if len(self.jwt_secret) < 32:
                raise ValueError("JWT_SECRET must be at least 32 characters outside memory mode.")
            if len(self.organizer_passcode) < 12:
                raise ValueError("ORGANIZER_PASSCODE must be at least 12 characters outside memory mode.")

    jwt_secret: str = ""
    jwt_ttl_hours: int = 12
    organizer_passcode: str = ""
    demo_event_passcode: str = ""

    cors_origins: str = "http://localhost:5173"

    # "supabase" uses the real database, "memory" keeps everything in RAM
    # so the frontend can be developed before the keys exist.
    repository: str = "supabase"

    node_binary: str = "node"

    # Remote self-hosted runner is the default. Local compiler execution must be opted into.
    runner_url: str = ""
    runner_mode: str = "remote"
    max_concurrent_runs: int = 4

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
