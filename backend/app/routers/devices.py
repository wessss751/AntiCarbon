"""Devices router."""

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db
from app.models.user import User
from app.schemas.device import DeviceCreate, DeviceRead, DeviceStatusRead, DeviceUpdate
from app.services.device_service import create_device, get_device_status, list_devices, update_device

router = APIRouter(prefix="/devices", tags=["devices"])


@router.get("", response_model=list[DeviceRead])
async def get_devices(
    site_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[DeviceRead]:
    """List devices optionally filtered by site."""

    return [DeviceRead.model_validate(device) for device in list_devices(db, current_user, site_id)]


@router.post("", response_model=DeviceRead, status_code=status.HTTP_201_CREATED)
async def post_device(
    payload: DeviceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DeviceRead:
    """Create a device."""

    return DeviceRead.model_validate(create_device(db, payload, current_user))


@router.patch("/{device_id}", response_model=DeviceRead)
async def patch_device(
    device_id: int,
    payload: DeviceUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DeviceRead:
    """Update a device."""

    return DeviceRead.model_validate(update_device(db, device_id, payload, current_user))


@router.get("/{device_id}/status", response_model=DeviceStatusRead)
async def device_status(
    device_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DeviceStatusRead:
    """Return a device status payload."""

    return get_device_status(db, device_id, current_user)
