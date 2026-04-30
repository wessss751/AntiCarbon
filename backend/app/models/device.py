"""IoT device model."""

from __future__ import annotations

from datetime import datetime
import enum

from sqlalchemy import DateTime, Enum, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class DeviceStatus(str, enum.Enum):
    """Allowed device statuses."""

    online = "online"
    offline = "offline"
    maintenance = "maintenance"


class IoTDevice(Base):
    """IoT device database model."""

    __tablename__ = "iot_devices"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    site_id: Mapped[int] = mapped_column(ForeignKey("sites.id"), nullable=False, index=True)
    device_name: Mapped[str] = mapped_column(String(255), nullable=False)
    mac_address: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    status: Mapped[DeviceStatus] = mapped_column(
        Enum(DeviceStatus, name="device_status", native_enum=False, validate_strings=True),
        nullable=False,
        default=DeviceStatus.offline,
    )
    last_seen: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    site: Mapped["Site"] = relationship("Site", back_populates="devices")
    sensors: Mapped[list["Sensor"]] = relationship("Sensor", back_populates="device")
