"""Alert threshold model."""

from __future__ import annotations

import enum

from sqlalchemy import Boolean, Enum, Float, ForeignKey, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.sensor import SensorType


class AlertSeverity(str, enum.Enum):
    """Allowed threshold severities."""

    info = "info"
    warning = "warning"
    critical = "critical"


class AlertThreshold(Base):
    """Alert threshold database model."""

    __tablename__ = "alert_thresholds"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    site_id: Mapped[int] = mapped_column(ForeignKey("sites.id"), nullable=False, index=True)
    sensor_type: Mapped[SensorType] = mapped_column(
        Enum(SensorType, name="threshold_sensor_type", native_enum=False, validate_strings=True),
        nullable=False,
    )
    min_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    max_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    severity: Mapped[AlertSeverity] = mapped_column(
        Enum(AlertSeverity, name="alert_severity", native_enum=False, validate_strings=True),
        nullable=False,
        default=AlertSeverity.warning,
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    site: Mapped["Site"] = relationship("Site", back_populates="thresholds")
    alerts: Mapped[list["Alert"]] = relationship("Alert", back_populates="threshold")
