"""Measurement service module."""

import csv
from datetime import datetime
from pathlib import Path

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.device import IoTDevice
from app.ml.anomaly import score_new_measurement
from app.ml.preprocessing import utc_now_naive
from app.models.measurement import Measurement
from app.models.sensor import Sensor
from app.models.user import User, UserRole
from app.schemas.measurement import MeasurementCreate
from app.services.access_service import get_accessible_site_ids, get_device_for_user, get_sensor_for_user
from app.services.alert_service import check_and_create_alert

EXPORT_DIR = Path("reports/exports")
EXPORT_DIR.mkdir(parents=True, exist_ok=True)


def create_measurement(db: Session, payload: MeasurementCreate, current_user: User) -> Measurement:
    """Create a measurement and run anomaly/alert logic."""

    sensor = get_sensor_for_user(db, payload.sensor_id, current_user)
    measurement = Measurement(
        sensor_id=payload.sensor_id,
        value=payload.value,
        measured_at=payload.measured_at or utc_now_naive(),
    )
    db.add(measurement)
    db.flush()
    score_new_measurement(db, measurement, sensor.id)
    check_and_create_alert(db, measurement, sensor)
    db.commit()
    db.refresh(measurement)
    return measurement


def list_measurements(
    db: Session,
    current_user: User,
    sensor_id: int | None = None,
    from_date: datetime | None = None,
    to_date: datetime | None = None,
    limit: int = 100,
) -> list[Measurement]:
    """List measurements with filters."""

    query = db.query(Measurement)
    if sensor_id is not None:
        get_sensor_for_user(db, sensor_id, current_user)
        query = query.filter(Measurement.sensor_id == sensor_id)
    elif current_user.role != UserRole.admin:
        accessible_site_ids = get_accessible_site_ids(db, current_user)
        if not accessible_site_ids:
            return []
        query = query.join(Measurement.sensor).join(Sensor.device).filter(IoTDevice.site_id.in_(accessible_site_ids))
    if from_date is not None:
        query = query.filter(Measurement.measured_at >= from_date)
    if to_date is not None:
        query = query.filter(Measurement.measured_at <= to_date)
    return query.order_by(Measurement.measured_at.desc()).limit(limit).all()


def get_latest_measurements_by_device(db: Session, device_id: int, current_user: User) -> list[Measurement]:
    """Return the latest measurement for each sensor attached to a device."""

    get_device_for_user(db, device_id, current_user)
    sensors = db.query(Sensor).filter(Sensor.device_id == device_id).order_by(Sensor.id.asc()).all()
    latest_rows: list[Measurement] = []
    for sensor in sensors:
        measurement = (
            db.query(Measurement)
            .filter(Measurement.sensor_id == sensor.id)
            .order_by(Measurement.measured_at.desc())
            .first()
        )
        if measurement is not None:
            latest_rows.append(measurement)
    return latest_rows


def export_measurements_csv(db: Session, sensor_id: int, current_user: User) -> Path:
    """Export measurements for one sensor to a CSV file."""

    get_sensor_for_user(db, sensor_id, current_user)
    rows = (
        db.query(Measurement)
        .filter(Measurement.sensor_id == sensor_id)
        .order_by(Measurement.measured_at.asc())
        .all()
    )
    file_path = EXPORT_DIR / f"measurements_{sensor_id}.csv"
    with file_path.open("w", newline="", encoding="utf-8") as csv_file:
        writer = csv.writer(csv_file)
        writer.writerow(["id", "sensor_id", "value", "measured_at", "is_anomaly", "anomaly_score"])
        for row in rows:
            writer.writerow(
                [
                    row.id,
                    row.sensor_id,
                    row.value,
                    row.measured_at.isoformat(),
                    row.is_anomaly,
                    row.anomaly_score,
                ]
            )
    return file_path
