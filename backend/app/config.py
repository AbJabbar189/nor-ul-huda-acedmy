import os
from typing import List, Optional, Union
from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "Noorul Huda Academy API"
    APP_ENV: str = "development"
    DEBUG: bool = False
    API_V1_PREFIX: str = "/api/v1"

    DATABASE_URL: str = "sqlite+aiosqlite:///./noorulhuda.db"

    SECRET_KEY: str = "insecure-default-change-me"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    CORS_ORIGINS: Union[List[str], str] = ["http://localhost:3000"]

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def normalize_database_url(cls, v: Union[str, None]) -> str:
        if not v:
            return "sqlite+aiosqlite:///./noorulhuda.db"
        url = str(v).strip()
        if url.startswith("postgres://"):
            return "postgresql+asyncpg://" + url[len("postgres://"):]
        if url.startswith("postgresql://") and "+asyncpg" not in url:
            return "postgresql+asyncpg://" + url[len("postgresql://"):]
        return url

    @field_validator("APP_ENV", mode="before")
    @classmethod
    def validate_and_normalize_app_env(cls, v: Union[str, None]) -> str:
        if v is None or not str(v).strip():
            raise ValueError("CRITICAL SECURITY ERROR: APP_ENV cannot be empty or missing.")
        norm = str(v).lower().strip()
        if norm in ("prod", "production"):
            return "production"
        if norm in ("dev", "development"):
            return "development"
        if norm in ("test", "testing"):
            return "test"
        if norm in ("stage", "staging"):
            return "staging"
        raise ValueError(
            f"CRITICAL SECURITY ERROR: Invalid APP_ENV '{v}'. Allowed environments: 'development', 'test', 'staging', 'production'."
        )

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v: Union[str, List[str]]) -> List[str]:
        if isinstance(v, str) and not v.startswith("["):
            return [i.strip() for i in v.split(",")]
        elif isinstance(v, (list, str)):
            return v  # handled by pydantic json decoder
        return ["http://localhost:3000"]

    @model_validator(mode="after")
    def validate_production_security(self) -> "Settings":
        """
        Enforce strict production safeguards:
        - Detects production deployment indicators to prevent silent fallback to development.
        - Prevents running in production with DEBUG=True.
        - Prevents running in production with default or weak SECRET_KEY.
        """
        # Production deployment fail-safe: check system environment variables
        prod_signals = [
            os.getenv("ENVIRONMENT", "").lower() == "production",
            os.getenv("NODE_ENV", "").lower() == "production",
            os.getenv("PRODUCTION", "").lower() in ("true", "1", "yes"),
            os.getenv("DEPLOYMENT_ENV", "").lower() == "production",
        ]
        if any(prod_signals) and self.APP_ENV != "production":
            raise ValueError(
                "CRITICAL SECURITY ERROR: Production deployment environment detected (via system environment), "
                "but APP_ENV is not set to 'production'. Silent fallback to development is prohibited."
            )

        if self.APP_ENV == "production":
            if self.DEBUG:
                raise ValueError("CRITICAL SECURITY ERROR: DEBUG must be False in production environment.")
            if self.SECRET_KEY == "insecure-default-change-me" or len(self.SECRET_KEY) < 32:
                raise ValueError(
                    "CRITICAL SECURITY ERROR: Production requires a secure SECRET_KEY of at least 32 characters."
                )
        return self


settings = Settings()
