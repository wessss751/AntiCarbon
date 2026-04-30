"""Measurements router."""

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db
from app.models.user import User
from app.schemas.measurement import MeasurementCreate, MeasurementRead
from app.services.measurement_service import (
    create_measurement,
    export_measurements_csv,
    get_latest_measurements_by_device,
    list_measurements,
)

router = APIRouter(prefix="/measurements", tags=["measurements"])


@router.post("", response_model=MeasurementRead, status_code=status.HTTP_201_CREATED)
async def post_measurement(
    payload: MeasurementCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MeasurementRead:
    """Create a measurement."""

    return MeasurementRead.model_validate(create_measurement(db, payload, current_user))


@router.get("", response_model=list[MeasurementRead])
async def get_measurements(
    sensor_id: int | None = Query(default=None),
    from_date: datetime | None = Query(default=None, alias="from"),
    to_date: datetime | None = Query(default=None, alias="to"),
    limit: int = Query(default=100, ge=1, le=1000),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[MeasurementRead]:
    """Get measurement history with optional filters."""

    rows = list_measurements(
        db,
        current_user,
        sensor_id=sensor_id,
        from_date=from_date,
        to_date=to_date,
        limit=limit,
    )
    return [MeasurementRead.model_validate(row) for row in rows]


@router.get("/latest", response_model=list[MeasurementRead])
async def latest_by_device(
    device_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[MeasurementRead]:
    """Return the latest measurement for each sensor of a device."""

    rows = get_latest_measurements_by_device(db, device_id, current_user)
    return [MeasurementRead.model_validate(row) for row in rows]


@router.get("/export")
async def export_measurements(
    sensor_id: int,
    format: str = Query(default="csv"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> FileResponse:
    """Export sensor measurement history as a CSV file."""

    if format.lower() != "csv":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only csv is supported")

    file_path = export_measurements_csv(db, sensor_id, current_user)
    return FileResponse(file_path, media_type="text/csv", filename=file_path.name)
