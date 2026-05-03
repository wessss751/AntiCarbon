"""Authentication schemas."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.schemas.email import ProjectEmail


class LoginRequest(BaseModel):
    """Schema for login requests."""

    email: ProjectEmail
    password: str


class RefreshRequest(BaseModel):
    """Schema for refresh requests."""

    refresh_token: str


class LogoutRequest(BaseModel):
    """Schema for logout requests."""

    refresh_token: str | None = None


class Token(BaseModel):
    """Schema for access and refresh token responses."""

    access_token: str
    refresh_token: str | None = None
    token_type: str = "bearer"


class TokenData(BaseModel):
    """Decoded token payload."""

    model_config = ConfigDict(from_attributes=True)

    user_id: int
    token_type: str
    expires_at: datetime | None = None


class LogoutResponse(BaseModel):
    """Schema for logout responses."""

    message: str
