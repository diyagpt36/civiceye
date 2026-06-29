from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    # Google AI Studio
    GEMINI_API_KEY: str

    # PostgreSQL + PostGIS
    DATABASE_URL: str = "postgresql://civiceye:civiceye@db:5432/civiceye"

    # Google Maps (used by frontend, exposed via API for config endpoint)
    GOOGLE_MAPS_API_KEY: str = ""

    # App
    APP_ENV: str = "development"
    ALLOWED_ORIGINS: list[str] = ["http://localhost:5173", "http://localhost:3000"]

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
