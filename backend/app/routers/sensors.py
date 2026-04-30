"""Sensors router."""

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db
from app.models.user import User
from app.schemas.sensor import SensorCreate, SensorRead, SensorUpdate
from app.services.sensor_service import create_sensor, list_sensors, update_sensor

router = APIRouter(prefix="/sensors", tags=["sensors"])


@router.get("", response_model=list[SensorRead])
async def get_sensors(
    device_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[SensorRead]:
    """List sensors optionally filtered by device."""

    return [SensorRead.model_validate(sensor) for sensor in list_sensors(db, current_user, device_id)]


@router.post("", response_model=SensorRead, status_code=status.HTTP_201_CREATED)
async def post_sensor(
    payload: SensorCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SensorRead:
    """Create a sensor."""

    return SensorRead.model_validate(create_sensor(db, payload, current_user))


@router.patch("/{sensor_id}", response_model=SensorRead)
async def patch_sensor(
    sensor_id: int,
    payload: SensorUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SensorRead:
    """Update a sensor."""

    return SensorRead.model_validate(update_sensor(db, sensor_id, payload, current_user))
