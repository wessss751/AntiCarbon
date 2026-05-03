"""Notification model."""

from __future__ import annotations

from datetime import datetime
import enum

from sqlalchemy import DateTime, Enum, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class NotificationChannel(str, enum.Enum):
    """Allowed notification channels."""

    email = "email"
    sms = "sms"
    push = "push"


class Notification(Base):
    """Notification database model."""

    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    alert_id: Mapped[int] = mapped_column(ForeignKey("alerts.id"), nullable=False, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    channel: Mapped[NotificationChannel] = mapped_column(
        Enum(NotificationChannel, name="notification_channel", native_enum=False, validate_strings=True),
        nullable=False,
        default=NotificationChannel.email,
    )
    sent_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    status: Mapped[str] = mapped_column(String(100), default="sent", nullable=False)

    alert: Mapped["Alert"] = relationship("Alert", back_populates="notifications")
    user: Mapped["User"] = relationship("User", back_populates="notifications")
