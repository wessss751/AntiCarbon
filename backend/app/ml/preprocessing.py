"""Shared preprocessing helpers for local prediction and anomaly workflows."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pandas as pd
from sqlalchemy.orm import Session

from app.ml.artifacts import load_preprocessing_config
from app.models.measurement import Measurement
from app.models.sensor import Sensor, SensorType


def utc_now_naive() -> datetime:
    """Return a naive UTC datetime without using deprecated utcnow()."""

    return datetime.now(UTC).replace(tzinfo=None)


def _normalize_dt(value: datetime) -> datetime:
    if value.tzinfo is not None:
        return value.astimezone(UTC).replace(tzinfo=None)
    return value


def _measurement_frame(rows: list[Measurement], value_column: str = "value", hourly: bool = False) -> pd.DataFrame:
    frame = pd.DataFrame([{"ds": _normalize_dt(row.measured_at), value_column: float(row.value)} for row in rows])
    if frame.empty:
        return frame

    frame["ds"] = pd.to_datetime(frame["ds"])
    frame = frame.sort_values("ds").reset_index(drop=True)

    if hourly:
        frame["ds"] = frame["ds"].dt.floor("h")
        frame = frame.groupby("ds", as_index=False)[value_column].mean()

    return frame


def _recent_sensor_rows(
    db: Session,
    sensor_id: int,
    since: datetime,
    until: datetime | None = None,
) -> list[Measurement]:
    query = (
        db.query(Measurement)
        .filter(Measurement.sensor_id == sensor_id, Measurement.measured_at >= since)
        .order_by(Measurement.measured_at.asc())
    )
    if until is not None:
        query = query.filter(Measurement.measured_at <= until)
    return query.all()


def _companion_frame(
    db: Session,
    sensor: Sensor,
    sensor_type: SensorType,
    since: datetime,
    until: datetime | None,
    hourly: bool,
    target_df: pd.DataFrame,
) -> pd.DataFrame:
    if target_df.empty:
        return pd.DataFrame(columns=["ds", "value"])

    if sensor.sensor_type == sensor_type:
        renamed = target_df.rename(columns={"y": "value"})
        return renamed[["ds", "value"]].copy()

    companion = (
        db.query(Sensor)
        .filter(
            Sensor.device_id == sensor.device_id,
            Sensor.sensor_type == sensor_type,
            Sensor.is_active.is_(True),
        )
        .first()
    )
    if companion is None:
        return pd.DataFrame(columns=["ds", "value"])

    rows = _recent_sensor_rows(db, companion.id, since=since, until=until)
    return _measurement_frame(rows, value_column="value", hourly=hourly)


def build_context_dataframe(
    db: Session,
    sensor_id: int,
    since: datetime | None = None,
    rows: list[Measurement] | None = None,
    hourly: bool = False,
) -> tuple[Sensor, pd.DataFrame]:
    """Build a contextual dataframe with y, temp, hum, hour, and day_of_week."""

    sensor = db.query(Sensor).filter(Sensor.id == sensor_id).first()
    if sensor is None:
        raise ValueError("Sensor not found")

    if rows is None:
        effective_since = since or (utc_now_naive() - timedelta(days=30))
        rows = _recent_sensor_rows(db, sensor_id, since=effective_since)
    else:
        effective_since = since or min((_normalize_dt(row.measured_at) for row in rows), default=utc_now_naive())

    target_df = _measurement_frame(rows, value_column="y", hourly=hourly)
    if target_df.empty:
        return sensor, pd.DataFrame(columns=["ds", "y", "temp", "hum", "hour", "day_of_week"])

    until = max((_normalize_dt(row.measured_at) for row in rows), default=None)
    temp_df = _companion_frame(db, sensor, SensorType.temperature, effective_since, until, hourly, target_df)
    hum_df = _companion_frame(db, sensor, SensorType.humidity, effective_since, until, hourly, target_df)

    merged = target_df.copy()
    if not temp_df.empty:
        merged = pd.merge_asof(
            merged.sort_values("ds"),
            temp_df.rename(columns={"value": "temp"}).sort_values("ds"),
            on="ds",
            direction="nearest",
        )
    else:
        merged["temp"] = pd.NA

    if not hum_df.empty:
        merged = pd.merge_asof(
            merged.sort_values("ds"),
            hum_df.rename(columns={"value": "hum"}).sort_values("ds"),
            on="ds",
            direction="nearest",
        )
    else:
        merged["hum"] = pd.NA

    config = load_preprocessing_config()
    fill_values = config.get("fill_values", {})

    if sensor.sensor_type == SensorType.temperature:
        merged["temp"] = merged["temp"].fillna(merged["y"])
    if sensor.sensor_type == SensorType.humidity:
        merged["hum"] = merged["hum"].fillna(merged["y"])

    merged["temp"] = pd.to_numeric(merged["temp"], errors="coerce")
    merged["hum"] = pd.to_numeric(merged["hum"], errors="coerce")
    merged["y"] = pd.to_numeric(merged["y"], errors="coerce")
    merged["temp"] = merged["temp"].ffill().bfill().fillna(float(fill_values.get("temp", 23.0)))
    merged["hum"] = merged["hum"].ffill().bfill().fillna(float(fill_values.get("hum", 50.0)))
    merged["y"] = merged["y"].fillna(float(fill_values.get("y", 400.0)))
    merged["hour"] = merged["ds"].dt.hour.astype(float)
    merged["day_of_week"] = merged["ds"].dt.dayofweek.astype(float)

    return sensor, merged[["ds", "y", "temp", "hum", "hour", "day_of_week"]].reset_index(drop=True)
