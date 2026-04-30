"""Unit tests for alert service."""

from app.models.alert import Alert
from app.models.alert_threshold import AlertSeverity, AlertThreshold
from app.models.measurement import Measurement
from app.models.notification import Notification
from app.services.alert_service import check_and_create_alert


def test_no_alert_when_value_in_range(test_db, test_sensor, test_site):
    """Values inside the threshold should not create alerts."""

    threshold = AlertThreshold(
        site_id=test_site.id,
        sensor_type=test_sensor.sensor_type,
        min_value=300.0,
        max_value=900.0,
        severity=AlertSeverity.warning,
        is_active=True,
    )
    measurement = Measurement(sensor_id=test_sensor.id, value=500.0)
    test_db.add_all([threshold, measurement])
    test_db.commit()
    test_db.refresh(measurement)

    alerts = check_and_create_alert(test_db, measurement, test_sensor)
    assert alerts == []


def test_alert_created_when_above_max(test_db, test_sensor, test_site):
    """Values above max should create an alert."""

    threshold = AlertThreshold(
        site_id=test_site.id,
        sensor_type=test_sensor.sensor_type,
        min_value=300.0,
        max_value=600.0,
        severity=AlertSeverity.critical,
        is_active=True,
    )
    measurement = Measurement(sensor_id=test_sensor.id, value=1000.0)
    test_db.add_all([threshold, measurement])
    test_db.commit()
    test_db.refresh(measurement)

    alerts = check_and_create_alert(test_db, measurement, test_sensor)
    assert len(alerts) == 1
    assert test_db.query(Alert).count() == 1


def test_alert_created_when_below_min(test_db, test_sensor, test_site):
    """Values below min should create an alert."""

    threshold = AlertThreshold(
        site_id=test_site.id,
        sensor_type=test_sensor.sensor_type,
        min_value=300.0,
        max_value=900.0,
        severity=AlertSeverity.warning,
        is_active=True,
    )
    measurement = Measurement(sensor_id=test_sensor.id, value=100.0)
    test_db.add_all([threshold, measurement])
    test_db.commit()
    test_db.refresh(measurement)

    alerts = check_and_create_alert(test_db, measurement, test_sensor)
    assert len(alerts) == 1


def test_alert_severity_matches_threshold(test_db, test_sensor, test_site):
    """Created alerts should copy threshold severity."""

    threshold = AlertThreshold(
        site_id=test_site.id,
        sensor_type=test_sensor.sensor_type,
        min_value=0.0,
        max_value=50.0,
        severity=AlertSeverity.critical,
        is_active=True,
    )
    measurement = Measurement(sensor_id=test_sensor.id, value=999.0)
    test_db.add_all([threshold, measurement])
    test_db.commit()
    test_db.refresh(measurement)

    alerts = check_and_create_alert(test_db, measurement, test_sensor)
    assert alerts[0].severity == AlertSeverity.critical


def test_notification_created_with_alert(test_db, test_sensor, test_site):
    """Creating an alert should also create notifications."""

    threshold = AlertThreshold(
        site_id=test_site.id,
        sensor_type=test_sensor.sensor_type,
        min_value=0.0,
        max_value=50.0,
        severity=AlertSeverity.critical,
        is_active=True,
    )
    measurement = Measurement(sensor_id=test_sensor.id, value=999.0)
    test_db.add_all([threshold, measurement])
    test_db.commit()
    test_db.refresh(measurement)

    check_and_create_alert(test_db, measurement, test_sensor)
    assert test_db.query(Notification).count() >= 1
