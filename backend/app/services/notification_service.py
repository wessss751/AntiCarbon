"""Notification service module."""

from __future__ import annotations

from datetime import datetime
from html import escape
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from sqlalchemy.orm import Session

from app.config import get_settings
from app.models.alert import Alert
from app.models.user import User, UserRole

settings = get_settings()


def _format_datetime(value: datetime | None) -> str:
    if value is None:
        return "--"
    return value.strftime("%d %b %Y, %H:%M")


def _sensor_label(alert: Alert) -> str:
    raw_value = alert.threshold.sensor_type.value
    return "CO2" if raw_value.lower() == "co2" else raw_value.title()


def _threshold_range(alert: Alert) -> str:
    threshold = alert.threshold
    parts: list[str] = []
    if threshold.min_value is not None:
        parts.append(f"min {threshold.min_value:g}")
    if threshold.max_value is not None:
        parts.append(f"max {threshold.max_value:g}")
    return " / ".join(parts) if parts else "monitoring threshold"


def _severity_color(severity: str) -> str:
    return {
        "critical": "#dc2626",
        "warning": "#f97316",
        "info": "#15803d",
    }.get(severity.lower(), "#15803d")


def _build_alert_plain_text(alert: Alert) -> str:
    measurement = alert.measurement
    sensor = measurement.sensor
    site = alert.threshold.site
    unit = sensor.unit if sensor else ""

    return "\n".join(
        [
            f"AntiCarbon {alert.severity.value.upper()} Alert",
            "",
            f"Site: {site.name}",
            f"Sensor: {_sensor_label(alert)}",
            f"Measured value: {measurement.value:g} {unit}".strip(),
            f"Threshold: {_threshold_range(alert)}",
            f"Status: {alert.status.value}",
            f"Triggered at: {_format_datetime(alert.triggered_at)}",
            "",
            "Recommended action: review the site dashboard, confirm device health, and acknowledge or resolve the alert after investigation.",
            "",
            "This is an automated AntiCarbon notification.",
        ]
    )


def _build_alert_html(alert: Alert) -> str:
    measurement = alert.measurement
    sensor = measurement.sensor
    site = alert.threshold.site
    severity = alert.severity.value
    severity_color = _severity_color(severity)
    unit = sensor.unit if sensor else ""

    return f"""\
<!doctype html>
<html>
  <body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f1f5f9;padding:24px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="640" cellspacing="0" cellpadding="0" style="width:640px;max-width:94%;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
            <tr>
              <td style="background:#0f172a;padding:20px 24px;color:#ffffff;">
                <div style="font-size:14px;font-weight:700;letter-spacing:.04em;">ANTICARBON</div>
                <div style="font-size:24px;line-height:32px;font-weight:700;margin-top:10px;">Telemetry alert requires review</div>
                <div style="font-size:14px;line-height:21px;color:#cbd5e1;margin-top:6px;">{escape(site.name)} | {_format_datetime(alert.triggered_at)}</div>
              </td>
            </tr>
            <tr>
              <td style="padding:24px;">
                <span style="display:inline-block;background:{severity_color};color:#ffffff;border-radius:999px;padding:7px 12px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;">{escape(severity)}</span>
                <h1 style="font-size:22px;line-height:30px;margin:18px 0 8px 0;color:#0f172a;">{escape(_sensor_label(alert))} threshold breached</h1>
                <p style="font-size:14px;line-height:22px;margin:0;color:#475569;">A monitored telemetry stream crossed its configured operating threshold. Review the dashboard and confirm site conditions before resolving the alert.</p>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:22px;border-collapse:collapse;">
                  <tr>
                    <td style="width:50%;padding:14px;background:#f8fafc;border:1px solid #e2e8f0;">
                      <div style="font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#64748b;font-weight:700;">Measured value</div>
                      <div style="font-size:26px;line-height:34px;font-weight:700;color:#0f172a;margin-top:5px;">{measurement.value:g} {escape(unit)}</div>
                    </td>
                    <td style="width:50%;padding:14px;background:#f8fafc;border:1px solid #e2e8f0;">
                      <div style="font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#64748b;font-weight:700;">Threshold</div>
                      <div style="font-size:18px;line-height:28px;font-weight:700;color:#0f172a;margin-top:5px;">{escape(_threshold_range(alert))}</div>
                    </td>
                  </tr>
                </table>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:22px;border-collapse:collapse;font-size:14px;">
                  <tr>
                    <td style="padding:10px 0;color:#64748b;border-bottom:1px solid #e2e8f0;">Site</td>
                    <td align="right" style="padding:10px 0;color:#0f172a;border-bottom:1px solid #e2e8f0;font-weight:700;">{escape(site.name)}</td>
                  </tr>
                  <tr>
                    <td style="padding:10px 0;color:#64748b;border-bottom:1px solid #e2e8f0;">Status</td>
                    <td align="right" style="padding:10px 0;color:#0f172a;border-bottom:1px solid #e2e8f0;font-weight:700;">{escape(alert.status.value.title())}</td>
                  </tr>
                  <tr>
                    <td style="padding:10px 0;color:#64748b;border-bottom:1px solid #e2e8f0;">Measurement ID</td>
                    <td align="right" style="padding:10px 0;color:#0f172a;border-bottom:1px solid #e2e8f0;font-weight:700;">#{alert.measurement_id}</td>
                  </tr>
                </table>

                <div style="margin-top:24px;padding:16px;background:#ecfdf5;border:1px solid #bbf7d0;border-radius:8px;">
                  <div style="font-size:13px;font-weight:700;color:#166534;">Recommended action</div>
                  <div style="font-size:14px;line-height:22px;color:#14532d;margin-top:5px;">Review the live dashboard, confirm device health, then acknowledge or resolve the alert after investigation.</div>
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;color:#64748b;font-size:12px;line-height:18px;">
                This automated message was sent by AntiCarbon. Keep alert routing active so site teams can respond quickly to threshold breaches.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
"""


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

    subject = f"[{alert.severity.value.upper()}] AntiCarbon alert for {alert.threshold.site.name}"
    plain_text = _build_alert_plain_text(alert)
    html_body = _build_alert_html(alert)

    if not settings.smtp_user or not settings.smtp_password:
        return "mocked"

    message = MIMEMultipart("alternative")
    message["Subject"] = subject
    message["From"] = settings.smtp_from
    message["To"] = to_email
    message.attach(MIMEText(plain_text, "plain", "utf-8"))
    message.attach(MIMEText(html_body, "html", "utf-8"))

    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as server:
        server.starttls()
        server.login(settings.smtp_user, settings.smtp_password)
        server.sendmail(settings.smtp_from, [to_email], message.as_string())

    return "sent"
