"""Alert and threshold schemas."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.alert import AlertStatus
from app.models.alert_threshold import AlertSeverity
from app.models.sensor import SensorType


class AlertThresholdBase(BaseModel):
    """Shared threshold fields."""

    site_id: int
    sensor_type: SensorType
    min_value: float | None = None
    max_value: float | None = None
    severity: AlertSeverity
    is_active: bool = True


class AlertThresholdCreate(AlertThresholdBase):
    """Schema for creating a threshold."""


class AlertThresholdUpdate(BaseModel):
    """Schema for updating a threshold."""

    site_id: int | None = None
    sensor_type: SensorType | None = None
    min_value: float | None = None
    max_value: float | None = None
    severity: AlertSeverity | None = None
    is_active: bool | None = None


class AlertThresholdRead(AlertThresholdBase):
    """Schema for reading thresholds."""

    model_config = ConfigDict(from_attributes=True)

    id: int


class AlertRead(BaseModel):
    """Schema for reading alerts."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    threshold_id: int
    measurement_id: int
    triggered_at: datetime
    severity: AlertSeverity
    status: AlertStatus
    resolved_at: datetime | None = None


class AlertUpdate(BaseModel):
    """Schema for updating alert state."""

    status: AlertStatus
    resolved_at: datetime | None = None
