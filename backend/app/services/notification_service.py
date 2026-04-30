"""Notification service module."""

import smtplib
from email.mime.text import MIMEText

from sqlalchemy.orm import Session

from app.config import get_settings
from app.models.alert import Alert
from app.models.user import User, UserRole

settings = get_settings()


def get_alert_recipients(db: Session, alert: Alert) -> list[User]:
    """Return the site owner plus all active admins for an alert."""

    recipients: dict[int, User] = {}
    site_owner = alert.threshold.site.user
    if site_owner.is_active:
        recipients[site_owner.id] = site_owner

    admins = db.query(User).filter(User.role == UserRole.admin, User.is_active.is_(True)).all()
    for admin in admins:
        recipients[admin.id] = admin

    return list(recipients.values())


def send_alert_email(alert: Alert, to_email: str) -> str:
    """Send an alert email or return a mocked status when SMTP is not configured."""

    subject = f"AntiCarbon alert #{alert.id}"
    body = (
        f"Alert severity: {alert.severity.value}\n"
        f"Alert status: {alert.status.value}\n"
        f"Measurement ID: {alert.measurement_id}\n"
        f"Triggered at: {alert.triggered_at.isoformat()}\n"
    )

    if not settings.smtp_user or not settings.smtp_password:
        return "mocked"

    message = MIMEText(body)
    message["Subject"] = subject
    message["From"] = settings.smtp_from
    message["To"] = to_email

    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as server:
        server.starttls()
        server.login(settings.smtp_user, settings.smtp_password)
        server.sendmail(settings.smtp_from, [to_email], message.as_string())

    return "sent"
