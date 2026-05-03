"""Device service module."""

from datetime import timedelta

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.device import DeviceStatus, IoTDevice
from app.ml.preprocessing import utc_now_naive
from app.models.user import User, UserRole
from app.schemas.device import DeviceCreate, DeviceStatusRead, DeviceUpdate
from app.services.access_service import get_accessible_site_ids, get_device_for_user, get_site_for_user


def list_devices(db: Session, current_user: User, site_id: int | None = None) -> list[IoTDevice]:
    """List devices with optional site filtering."""

    query = db.query(IoTDevice)
    if site_id is not None:
        get_site_for_user(db, site_id, current_user)
        query = query.filter(IoTDevice.site_id == site_id)
    elif current_user.role != UserRole.admin:
        accessible_site_ids = get_accessible_site_ids(db, current_user)
        if not accessible_site_ids:
            return []
        query = query.filter(IoTDevice.site_id.in_(accessible_site_ids))
    return query.order_by(IoTDevice.id.asc()).all()


def get_device_or_404(db: Session, device_id: int) -> IoTDevice:
    """Return a device or raise 404."""

    device = db.query(IoTDevice).filter(IoTDevice.id == device_id).first()
    if device is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found")
    return device


def create_device(db: Session, payload: DeviceCreate, current_user: User) -> IoTDevice:
    """Create a new IoT device."""

    get_site_for_user(db, payload.site_id, current_user)
    existing = db.query(IoTDevice).filter(IoTDevice.mac_address == payload.mac_address).first()
    if existing is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="MAC address already exists")

    device = IoTDevice(
        site_id=payload.site_id,
        device_name=payload.device_name,
        mac_address=payload.mac_address,
        status=DeviceStatus.offline,
    )
    db.add(device)
    db.commit()
    db.refresh(device)
    return device


def update_device(db: Session, device_id: int, payload: DeviceUpdate, current_user: User) -> IoTDevice:
    """Update an IoT device."""

    device = get_device_for_user(db, device_id, current_user)
    update_data = payload.model_dump(exclude_none=True)
    mac_address = update_data.get("mac_address")
    if mac_address is not None:
        existing = db.query(IoTDevice).filter(IoTDevice.mac_address == mac_address, IoTDevice.id != device_id).first()
        if existing is not None:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="MAC address already exists")
    if "site_id" in update_data:
        get_site_for_user(db, update_data["site_id"], current_user)

    for field, value in update_data.items():
        setattr(device, field, value)
    db.commit()
    db.refresh(device)
    return device


def get_device_status(db: Session, device_id: int, current_user: User) -> DeviceStatusRead:
    """Return device status and last seen timestamp."""

    device = get_device_for_user(db, device_id, current_user)
    status_value = device.status
    if device.last_seen is None or utc_now_naive() - device.last_seen > timedelta(minutes=2):
        status_value = DeviceStatus.offline
    return DeviceStatusRead(status=status_value, last_seen=device.last_seen)
