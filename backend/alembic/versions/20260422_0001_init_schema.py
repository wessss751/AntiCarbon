"""Initial schema.

Revision ID: 20260422_0001
Revises:
Create Date: 2026-04-22 00:00:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20260422_0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Apply initial schema migration."""

    user_role = sa.Enum("admin", "env_manager", "technician", "site_manager", "analyst", name="user_role")
    device_status = sa.Enum("online", "offline", "maintenance", name="device_status")
    sensor_type = sa.Enum("CO2", "temperature", "humidity", name="sensor_type")
    threshold_sensor_type = sa.Enum("CO2", "temperature", "humidity", name="threshold_sensor_type")
    alert_severity = sa.Enum("info", "warning", "critical", name="alert_severity")
    alert_instance_severity = sa.Enum("info", "warning", "critical", name="alert_instance_severity")
    alert_status = sa.Enum("active", "resolved", "acknowledged", name="alert_status")
    notification_channel = sa.Enum("email", "sms", "push", name="notification_channel")

    bind = op.get_bind()
    user_role.create(bind, checkfirst=True)
    device_status.create(bind, checkfirst=True)
    sensor_type.create(bind, checkfirst=True)
    threshold_sensor_type.create(bind, checkfirst=True)
    alert_severity.create(bind, checkfirst=True)
    alert_instance_severity.create(bind, checkfirst=True)
    alert_status.create(bind, checkfirst=True)
    notification_channel.create(bind, checkfirst=True)

    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("full_name", sa.String(length=255), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False, unique=True),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("role", user_role, nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
    )
    op.create_index("ix_users_id", "users", ["id"])
    op.create_index("ix_users_email", "users", ["email"])

    op.create_table(
        "sites",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("address", sa.String(length=500), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_sites_id", "sites", ["id"])

    op.create_table(
        "iot_devices",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("site_id", sa.Integer(), sa.ForeignKey("sites.id"), nullable=False),
        sa.Column("device_name", sa.String(length=255), nullable=False),
        sa.Column("mac_address", sa.String(length=64), nullable=False, unique=True),
        sa.Column("status", device_status, nullable=False),
        sa.Column("last_seen", sa.DateTime(), nullable=True),
    )
    op.create_index("ix_iot_devices_id", "iot_devices", ["id"])
    op.create_index("ix_iot_devices_mac_address", "iot_devices", ["mac_address"])

    op.create_table(
        "sensors",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("device_id", sa.Integer(), sa.ForeignKey("iot_devices.id"), nullable=False),
        sa.Column("sensor_type", sensor_type, nullable=False),
        sa.Column("unit", sa.String(length=50), nullable=False),
        sa.Column("min_range", sa.Float(), nullable=False),
        sa.Column("max_range", sa.Float(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
    )
    op.create_index("ix_sensors_id", "sensors", ["id"])

    op.create_table(
        "measurements",
        sa.Column("id", sa.BigInteger(), primary_key=True),
        sa.Column("sensor_id", sa.Integer(), sa.ForeignKey("sensors.id"), nullable=False),
        sa.Column("value", sa.Float(), nullable=False),
        sa.Column("measured_at", sa.DateTime(), nullable=False),
        sa.Column("is_anomaly", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("anomaly_score", sa.Float(), nullable=True),
    )
    op.create_index("ix_measurements_id", "measurements", ["id"])
    op.create_index("ix_measurements_sensor_id", "measurements", ["sensor_id"])
    op.create_index("ix_measurements_measured_at", "measurements", ["measured_at"])

    op.create_table(
        "alert_thresholds",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("site_id", sa.Integer(), sa.ForeignKey("sites.id"), nullable=False),
        sa.Column("sensor_type", threshold_sensor_type, nullable=False),
        sa.Column("min_value", sa.Float(), nullable=True),
        sa.Column("max_value", sa.Float(), nullable=True),
        sa.Column("severity", alert_severity, nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
    )
    op.create_index("ix_alert_thresholds_id", "alert_thresholds", ["id"])
    op.create_index("ix_alert_thresholds_site_id", "alert_thresholds", ["site_id"])

    op.create_table(
        "alerts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("threshold_id", sa.Integer(), sa.ForeignKey("alert_thresholds.id"), nullable=False),
        sa.Column("measurement_id", sa.BigInteger(), sa.ForeignKey("measurements.id"), nullable=False),
        sa.Column("triggered_at", sa.DateTime(), nullable=False),
        sa.Column("severity", alert_instance_severity, nullable=False),
        sa.Column("status", alert_status, nullable=False),
        sa.Column("resolved_at", sa.DateTime(), nullable=True),
    )
    op.create_index("ix_alerts_id", "alerts", ["id"])

    op.create_table(
        "notifications",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("alert_id", sa.Integer(), sa.ForeignKey("alerts.id"), nullable=False),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("channel", notification_channel, nullable=False),
        sa.Column("sent_at", sa.DateTime(), nullable=False),
        sa.Column("status", sa.String(length=100), nullable=False),
    )
    op.create_index("ix_notifications_id", "notifications", ["id"])

    op.create_table(
        "reports",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("site_id", sa.Integer(), sa.ForeignKey("sites.id"), nullable=False),
        sa.Column("report_type", sa.String(length=50), nullable=False),
        sa.Column("period_start", sa.Date(), nullable=False),
        sa.Column("period_end", sa.Date(), nullable=False),
        sa.Column("file_path", sa.String(length=500), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_reports_id", "reports", ["id"])

    op.create_table(
        "predictions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("sensor_id", sa.Integer(), sa.ForeignKey("sensors.id"), nullable=False),
        sa.Column("model_type", sa.String(length=100), nullable=False),
        sa.Column("predicted_value", sa.Float(), nullable=False),
        sa.Column("predicted_at", sa.DateTime(), nullable=False),
        sa.Column("horizon_hours", sa.Integer(), nullable=False),
        sa.Column("confidence_score", sa.Float(), nullable=False),
    )
    op.create_index("ix_predictions_id", "predictions", ["id"])
    op.create_index("ix_predictions_sensor_id", "predictions", ["sensor_id"])
    op.create_index("ix_predictions_predicted_at", "predictions", ["predicted_at"])


def downgrade() -> None:
    """Revert initial schema migration."""

    op.drop_index("ix_predictions_predicted_at", table_name="predictions")
    op.drop_index("ix_predictions_sensor_id", table_name="predictions")
    op.drop_index("ix_predictions_id", table_name="predictions")
    op.drop_table("predictions")

    op.drop_index("ix_reports_id", table_name="reports")
    op.drop_table("reports")

    op.drop_index("ix_notifications_id", table_name="notifications")
    op.drop_table("notifications")

    op.drop_index("ix_alerts_id", table_name="alerts")
    op.drop_table("alerts")

    op.drop_index("ix_alert_thresholds_site_id", table_name="alert_thresholds")
    op.drop_index("ix_alert_thresholds_id", table_name="alert_thresholds")
    op.drop_table("alert_thresholds")

    op.drop_index("ix_measurements_measured_at", table_name="measurements")
    op.drop_index("ix_measurements_sensor_id", table_name="measurements")
    op.drop_index("ix_measurements_id", table_name="measurements")
    op.drop_table("measurements")

    op.drop_index("ix_sensors_id", table_name="sensors")
    op.drop_table("sensors")

    op.drop_index("ix_iot_devices_mac_address", table_name="iot_devices")
    op.drop_index("ix_iot_devices_id", table_name="iot_devices")
    op.drop_table("iot_devices")

    op.drop_index("ix_sites_id", table_name="sites")
    op.drop_table("sites")

    op.drop_index("ix_users_email", table_name="users")
    op.drop_index("ix_users_id", table_name="users")
    op.drop_table("users")

    bind = op.get_bind()
    sa.Enum(name="notification_channel").drop(bind, checkfirst=True)
    sa.Enum(name="alert_status").drop(bind, checkfirst=True)
    sa.Enum(name="alert_instance_severity").drop(bind, checkfirst=True)
    sa.Enum(name="alert_severity").drop(bind, checkfirst=True)
    sa.Enum(name="threshold_sensor_type").drop(bind, checkfirst=True)
    sa.Enum(name="sensor_type").drop(bind, checkfirst=True)
    sa.Enum(name="device_status").drop(bind, checkfirst=True)
    sa.Enum(name="user_role").drop(bind, checkfirst=True)
