"""User schemas."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.user import UserRole
from app.schemas.email import ProjectEmail


class UserBase(BaseModel):
    """Shared user fields."""

    full_name: str
    email: ProjectEmail
    role: UserRole


class UserCreate(UserBase):
    """Schema for creating users."""

    password: str
    is_active: bool = True


class UserUpdate(BaseModel):
    """Schema for partially updating users."""

    full_name: str | None = None
    email: ProjectEmail | None = None
    password: str | None = None
    role: UserRole | None = None
    is_active: bool | None = None


class UserRead(UserBase):
    """Schema for reading users."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    is_active: bool
