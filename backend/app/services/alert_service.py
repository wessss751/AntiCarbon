"""Alert service module."""

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.alert import Alert, AlertStatus
from app.models.alert_threshold import AlertSeverity, AlertThreshold
from app.models.measurement import Measurement
from app.ml.preprocessing import utc_now_naive
from app.models.notification import Notification, NotificationChannel
from app.models.sensor import Sensor, SensorType
from app.models.user import User, UserRole
from app.services.access_service import (
    get_accessible_site_ids,
    get_alert_for_user,
    get_site_for_user,
    get_threshold_for_user,
)
from app.services.notification_service import get_alert_recipients, send_alert_email


def should_trigger_alert(value: float, min_value: float | None, max_value: float | None) -> bool:
    """Check whether a sensor value violates threshold bounds."""

    below_min = min_value is not None and value < min_value
    above_max = max_value is not None and value > max_value
    return below_min or above_max


def check_and_create_alert(db: Session, measurement: Measurement, sensor: Sensor) -> list[Alert]:
    """Create alerts and notifications for threshold breaches."""

    site = sensor.device.site
    thresholds = (
        db.query(AlertThreshold)
        .filter(
            AlertThreshold.site_id == site.id,
            AlertThreshold.sensor_type == sensor.sensor_type,
            AlertThreshold.is_active.is_(True),
        )
        .all()
    )

    created_alerts: list[Alert] = []
    for threshold in thresholds:
        if not should_trigger_alert(measurement.value, threshold.min_value, threshold.max_value):
            continue

        alert = Alert(
            threshold_id=threshold.id,
            measurement_id=measurement.id,
            severity=threshold.severity,
            status=AlertStatus.active,
        )
        db.add(alert)
        db.flush()

        for recipient in get_alert_recipients(db, alert):
            delivery_status = send_alert_email(alert, recipient.email)
            notification = Notification(
                alert_id=alert.id,
                user_id=recipient.id,
                channel=NotificationChannel.email,
                status=delivery_status,
            )
            db.add(notification)

        created_alerts.append(alert)

    db.flush()
    return created_alerts


def evaluate_measurement_alerts(db: Session, measurement: Measurement, sensor: Sensor) -> list[Alert]:
    """Backward-compatible alias for measurement alert evaluation."""

    return check_and_create_alert(db, measurement, sensor)


def list_alerts(
    db: Session,
    current_user: User,
    status_filter: AlertStatus | None = None,
    severity: AlertSeverity | None = None,
    site_id: int | None = None,
) -> list[Alert]:
    """List alerts with optional filters."""

    query = db.query(Alert).join(Alert.threshold)
    if site_id is not None:
        get_site_for_user(db, site_id, current_user)
        query = query.filter(AlertThreshold.site_id == site_id)
    elif current_user.role != UserRole.admin:
        accessible_site_ids = get_accessible_site_ids(db, current_user)
        if not accessible_site_ids:
            return []
        query = query.filter(AlertThreshold.site_id.in_(accessible_site_ids))
    if status_filter is not None:
        query = query.filter(Alert.status == status_filter)
    if severity is not None:
        query = query.filter(Alert.severity == severity)
    return query.order_by(Alert.triggered_at.desc()).all()


def get_alert_or_404(db: Session, alert_id: int) -> Alert:
    """Return an alert or raise 404."""

    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if alert is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found")
    return alert


def resolve_alert(db: Session, alert_id: int, current_user: User) -> Alert:
    """Resolve an active alert."""

    alert = get_alert_for_user(db, alert_id, current_user)
    alert.status = AlertStatus.resolved
    alert.resolved_at = utc_now_naive()
    db.commit()
    db.refresh(alert)
    return alert


def acknowledge_alert(db: Session, alert_id: int, current_user: User) -> Alert:
    """Acknowledge an active alert."""

    alert = get_alert_for_user(db, alert_id, current_user)
    alert.status = AlertStatus.acknowledged
    db.commit()
    db.refresh(alert)
    return alert


def list_thresholds(db: Session, current_user: User, site_id: int | None = None) -> list[AlertThreshold]:
    """List thresholds with an optional site filter."""

    query = db.query(AlertThreshold)
    if site_id is not None:
        get_site_for_user(db, site_id, current_user)
        query = query.filter(AlertThreshold.site_id == site_id)
    elif current_user.role != UserRole.admin:
        accessible_site_ids = get_accessible_site_ids(db, current_user)
        if not accessible_site_ids:
            return []
        query = query.filter(AlertThreshold.site_id.in_(accessible_site_ids))
    return query.order_by(AlertThreshold.id.asc()).all()


def get_threshold_or_404(db: Session, threshold_id: int) -> AlertThreshold:
    """Return a threshold or raise 404."""

    threshold = db.query(AlertThreshold).filter(AlertThreshold.id == threshold_id).first()
    if threshold is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Threshold not found")
    return threshold


def create_threshold(db: Session, threshold_data: dict, current_user: User) -> AlertThreshold:
    """Create a new alert threshold."""

    get_site_for_user(db, threshold_data["site_id"], current_user)
    threshold = AlertThreshold(**threshold_data)
    db.add(threshold)
    db.commit()
    db.refresh(threshold)
    return threshold


def update_threshold(db: Session, threshold_id: int, threshold_data: dict, current_user: User) -> AlertThreshold:
    """Update an existing threshold."""

    threshold = get_threshold_for_user(db, threshold_id, current_user)
    if "site_id" in threshold_data:
        get_site_for_user(db, threshold_data["site_id"], current_user)
    for field, value in threshold_data.items():
        setattr(threshold, field, value)
    db.commit()
    db.refresh(threshold)
    return threshold


def delete_threshold(db: Session, threshold_id: int, current_user: User) -> None:
    """Delete an alert threshold."""

    threshold = get_threshold_for_user(db, threshold_id, current_user)
    db.delete(threshold)
    db.commit()
