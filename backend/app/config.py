from typing import List, Union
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
        - Prevents running in production with DEBUG=True.
        - Prevents running in production with default or weak SECRET_KEY.
        """
        if self.APP_ENV.lower() == "production":
            if self.DEBUG:
                raise ValueError("CRITICAL SECURITY ERROR: DEBUG must be False in production environment.")
            if self.SECRET_KEY == "insecure-default-change-me" or len(self.SECRET_KEY) < 32:
                raise ValueError(
                    "CRITICAL SECURITY ERROR: Production requires a secure SECRET_KEY of at least 32 characters."
                )
        return self


settings = Settings()
