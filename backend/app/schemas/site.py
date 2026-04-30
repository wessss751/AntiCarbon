"""Site schemas."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class SiteBase(BaseModel):
    """Shared site fields."""

    name: str
    address: str


class SiteCreate(SiteBase):
    """Schema for creating sites."""

    user_id: int | None = None


class SiteUpdate(BaseModel):
    """Schema for updating sites."""

    user_id: int | None = None
    name: str | None = None
    address: str | None = None


class SiteRead(SiteBase):
    """Schema for reading sites."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    created_at: datetime
