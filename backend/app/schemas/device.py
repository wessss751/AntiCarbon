"""Device schemas."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.device import DeviceStatus


class DeviceBase(BaseModel):
    """Shared device fields."""

    site_id: int
    device_name: str
    mac_address: str


class DeviceCreate(DeviceBase):
    """Schema for creating devices."""


class DeviceUpdate(BaseModel):
    """Schema for updating devices."""

    site_id: int | None = None
    device_name: str | None = None
    mac_address: str | None = None
    status: DeviceStatus | None = None


class DeviceRead(DeviceBase):
    """Schema for reading devices."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    status: DeviceStatus
    last_seen: datetime | None = None


class DeviceStatusRead(BaseModel):
    """Schema for device status endpoint."""

    status: DeviceStatus
    last_seen: datetime | None = None
