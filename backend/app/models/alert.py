"""Alert model."""

from __future__ import annotations

from datetime import datetime
import enum

from sqlalchemy import DateTime, Enum, ForeignKey, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.alert_threshold import AlertSeverity


class AlertStatus(str, enum.Enum):
    """Allowed alert statuses."""

    active = "active"
    resolved = "resolved"
    acknowledged = "acknowledged"


class Alert(Base):
    """Alert database model."""

    __tablename__ = "alerts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    threshold_id: Mapped[int] = mapped_column(ForeignKey("alert_thresholds.id"), nullable=False, index=True)
    measurement_id: Mapped[int] = mapped_column(ForeignKey("measurements.id"), nullable=False, index=True)
    triggered_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    severity: Mapped[AlertSeverity] = mapped_column(
        Enum(AlertSeverity, name="alert_instance_severity", native_enum=False, validate_strings=True),
        nullable=False,
    )
    status: Mapped[AlertStatus] = mapped_column(
        Enum(AlertStatus, name="alert_status", native_enum=False, validate_strings=True),
        default=AlertStatus.active,
        nullable=False,
    )
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    threshold: Mapped["AlertThreshold"] = relationship("AlertThreshold", back_populates="alerts")
    measurement: Mapped["Measurement"] = relationship("Measurement", back_populates="alerts")
    notifications: Mapped[list["Notification"]] = relationship("Notification", back_populates="alert")
