"""Sensor schemas."""

from pydantic import BaseModel, ConfigDict

from app.models.sensor import SensorType


class SensorBase(BaseModel):
    """Shared sensor fields."""

    device_id: int
    sensor_type: SensorType
    unit: str
    min_range: float
    max_range: float
    is_active: bool = True


class SensorCreate(SensorBase):
    """Schema for creating sensors."""


class SensorUpdate(BaseModel):
    """Schema for updating sensors."""

    device_id: int | None = None
    sensor_type: SensorType | None = None
    unit: str | None = None
    min_range: float | None = None
    max_range: float | None = None
    is_active: bool | None = None


class SensorRead(SensorBase):
    """Schema for reading sensors."""

    model_config = ConfigDict(from_attributes=True)

    id: int
