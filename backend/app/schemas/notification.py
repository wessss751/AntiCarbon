"""Notification schemas."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.notification import NotificationChannel


class NotificationRead(BaseModel):
    """Schema for reading notifications."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    alert_id: int
    user_id: int
    channel: NotificationChannel
    sent_at: datetime
    status: str
