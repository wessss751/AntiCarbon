"""Sensor model."""

from __future__ import annotations

import enum

from sqlalchemy import Boolean, Enum, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class SensorType(str, enum.Enum):
    """Allowed sensor types."""

    co2 = "CO2"
    temperature = "temperature"
    humidity = "humidity"


class Sensor(Base):
    """Sensor database model."""

    __tablename__ = "sensors"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    device_id: Mapped[int] = mapped_column(ForeignKey("iot_devices.id"), nullable=False, index=True)
    sensor_type: Mapped[SensorType] = mapped_column(
        Enum(SensorType, name="sensor_type", native_enum=False, validate_strings=True),
        nullable=False,
    )
    unit: Mapped[str] = mapped_column(String(50), nullable=False)
    min_range: Mapped[float] = mapped_column(Float, nullable=False)
    max_range: Mapped[float] = mapped_column(Float, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    device: Mapped["IoTDevice"] = relationship("IoTDevice", back_populates="sensors")
    measurements: Mapped[list["Measurement"]] = relationship("Measurement", back_populates="sensor")
    predictions: Mapped[list["Prediction"]] = relationship("Prediction", back_populates="sensor")
