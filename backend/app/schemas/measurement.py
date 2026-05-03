"""Measurement schemas."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class MeasurementBase(BaseModel):
    """Shared measurement fields."""

    sensor_id: int
    value: float
    measured_at: datetime | None = None


class MeasurementCreate(MeasurementBase):
    """Schema for creating a measurement."""


class MeasurementRead(MeasurementBase):
    """Schema for reading measurements."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    measured_at: datetime
    is_anomaly: bool
    anomaly_score: float | None = None


class MQTTMeasurementPayload(BaseModel):
    """Schema for ESP32 MQTT payload."""

    co2: float
    temperature: float
    humidity: float
    mac: str
    timestamp: datetime | None = None
