"""Sensor service module."""

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.device import IoTDevice
from app.models.sensor import Sensor
from app.models.user import User, UserRole
from app.schemas.sensor import SensorCreate, SensorUpdate
from app.services.access_service import get_accessible_site_ids, get_device_for_user, get_sensor_for_user


def list_sensors(db: Session, current_user: User, device_id: int | None = None) -> list[Sensor]:
    """List sensors with optional device filtering."""

    query = db.query(Sensor)
    if device_id is not None:
        get_device_for_user(db, device_id, current_user)
        query = query.filter(Sensor.device_id == device_id)
    elif current_user.role != UserRole.admin:
        accessible_site_ids = get_accessible_site_ids(db, current_user)
        if not accessible_site_ids:
            return []
        query = query.join(Sensor.device).filter(IoTDevice.site_id.in_(accessible_site_ids))
    return query.order_by(Sensor.id.asc()).all()


def get_sensor_or_404(db: Session, sensor_id: int) -> Sensor:
    """Return a sensor or raise 404."""

    sensor = db.query(Sensor).filter(Sensor.id == sensor_id).first()
    if sensor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sensor not found")
    return sensor


def create_sensor(db: Session, payload: SensorCreate, current_user: User) -> Sensor:
    """Create a new sensor."""

    get_device_for_user(db, payload.device_id, current_user)
    sensor = Sensor(**payload.model_dump())
    db.add(sensor)
    db.commit()
    db.refresh(sensor)
    return sensor


def update_sensor(db: Session, sensor_id: int, payload: SensorUpdate, current_user: User) -> Sensor:
    """Update a sensor."""

    sensor = get_sensor_for_user(db, sensor_id, current_user)
    update_data = payload.model_dump(exclude_none=True)
    if "device_id" in update_data:
        get_device_for_user(db, update_data["device_id"], current_user)
    for field, value in update_data.items():
        setattr(sensor, field, value)

    db.commit()
    db.refresh(sensor)
    return sensor
