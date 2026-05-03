"""Measurement model."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import BigInteger, Boolean, DateTime, Float, ForeignKey, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

measurement_pk_type = BigInteger().with_variant(Integer, "sqlite")


class Measurement(Base):
    """Measurement database model."""

    __tablename__ = "measurements"

    id: Mapped[int] = mapped_column(measurement_pk_type, primary_key=True, autoincrement=True, index=True)
    sensor_id: Mapped[int] = mapped_column(ForeignKey("sensors.id"), nullable=False, index=True)
    value: Mapped[float] = mapped_column(Float, nullable=False)
    measured_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, index=True, nullable=False)
    is_anomaly: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    anomaly_score: Mapped[float | None] = mapped_column(Float, nullable=True)

    sensor: Mapped["Sensor"] = relationship("Sensor", back_populates="measurements")
    alerts: Mapped[list["Alert"]] = relationship("Alert", back_populates="measurement")
