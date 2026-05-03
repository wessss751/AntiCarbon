"""Shared access-control helpers for site-scoped resources."""

from __future__ import annotations

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.alert import Alert
from app.models.alert_threshold import AlertThreshold
from app.models.device import IoTDevice
from app.models.report import Report
from app.models.sensor import Sensor
from app.models.site import Site
from app.models.user import User, UserRole

THRESHOLD_MANAGER_ROLES = {UserRole.admin, UserRole.env_manager}
REPORT_VIEWER_ROLES = {UserRole.admin, UserRole.env_manager, UserRole.site_manager}
PREDICTION_VIEWER_ROLES = {UserRole.admin, UserRole.env_manager, UserRole.analyst}


def ensure_role(current_user: User, allowed_roles: set[UserRole], detail: str = "Insufficient permissions") -> None:
    """Ensure the current user has one of the allowed roles."""

    if current_user.role not in allowed_roles:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=detail)


def ensure_site_access(site: Site, current_user: User) -> None:
    """Ensure the current user can access the provided site."""

    if current_user.role != UserRole.admin and site.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")


def get_accessible_site_ids(db: Session, current_user: User) -> list[int]:
    """Return the list of site ids visible to the current user."""

    query = db.query(Site.id).order_by(Site.id.asc())
    if current_user.role != UserRole.admin:
        query = query.filter(Site.user_id == current_user.id)
    return [site_id for (site_id,) in query.all()]


def get_site_for_user(db: Session, site_id: int, current_user: User) -> Site:
    """Return a site after checking visibility."""

    site = db.query(Site).filter(Site.id == site_id).first()
    if site is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Site not found")
    ensure_site_access(site, current_user)
    return site


def get_device_for_user(db: Session, device_id: int, current_user: User) -> IoTDevice:
    """Return a device after checking site access."""

    device = db.query(IoTDevice).filter(IoTDevice.id == device_id).first()
    if device is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found")
    ensure_site_access(device.site, current_user)
    return device


def get_sensor_for_user(db: Session, sensor_id: int, current_user: User) -> Sensor:
    """Return a sensor after checking device/site access."""

    sensor = db.query(Sensor).filter(Sensor.id == sensor_id).first()
    if sensor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sensor not found")
    ensure_site_access(sensor.device.site, current_user)
    return sensor


def get_threshold_for_user(db: Session, threshold_id: int, current_user: User) -> AlertThreshold:
    """Return a threshold after checking site access."""

    threshold = db.query(AlertThreshold).filter(AlertThreshold.id == threshold_id).first()
    if threshold is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Threshold not found")
    ensure_site_access(threshold.site, current_user)
    return threshold


def get_alert_for_user(db: Session, alert_id: int, current_user: User) -> Alert:
    """Return an alert after checking the threshold site access."""

    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if alert is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found")
    ensure_site_access(alert.threshold.site, current_user)
    return alert


def get_report_for_user(db: Session, report_id: int, current_user: User) -> Report:
    """Return a report after checking site access."""

    report = db.query(Report).filter(Report.id == report_id).first()
    if report is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")
    ensure_site_access(report.site, current_user)
    return report
