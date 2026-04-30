"""Application configuration module."""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings loaded from environment variables."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    app_name: str = "AntiCarbon API"
    environment: str = Field(default="development", alias="ENVIRONMENT")

    database_url: str = Field(
        default="postgresql://postgres:postgres@localhost:5432/anticarbon",
        alias="DATABASE_URL",
    )
    secret_key: str = Field(
        default="your-secret-key-minimum-32-chars",
        alias="SECRET_KEY",
    )
    algorithm: str = Field(default="HS256", alias="ALGORITHM")
    access_token_expire_minutes: int = Field(
        default=30,
        alias="ACCESS_TOKEN_EXPIRE_MINUTES",
    )
    refresh_token_expire_days: int = Field(
        default=7,
        alias="REFRESH_TOKEN_EXPIRE_DAYS",
    )

    mqtt_broker: str = Field(default="localhost", alias="MQTT_BROKER")
    mqtt_port: int = Field(default=1883, alias="MQTT_PORT")
    mqtt_topic: str = Field(default="anticarbon/devices/#", alias="MQTT_TOPIC")

    smtp_host: str = Field(default="smtp.gmail.com", alias="SMTP_HOST")
    smtp_port: int = Field(default=587, alias="SMTP_PORT")
    smtp_user: str = Field(default="your@email.com", alias="SMTP_USER")
    smtp_password: str = Field(default="your-app-password", alias="SMTP_PASSWORD")
    smtp_from: str = Field(default="anticarbon@yourdomain.com", alias="SMTP_FROM")


@lru_cache
def get_settings() -> Settings:
    """Return cached settings instance."""

    return Settings()
