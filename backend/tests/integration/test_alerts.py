"""Integration tests for alert routes."""

from app.models.alert import Alert
from app.models.alert_threshold import AlertSeverity


def _create_threshold(client, auth_headers, test_site, sensor_type="CO2", severity="critical", min_value=0.0, max_value=800.0):
    return client.post(
        "/thresholds",
        headers=auth_headers,
        json={
            "site_id": test_site.id,
            "sensor_type": sensor_type,
            "min_value": min_value,
            "max_value": max_value,
            "severity": severity,
            "is_active": True,
        },
    )


def test_alert_auto_created_on_threshold_breach(client, auth_headers, test_db, test_sensor, test_site):
    """Threshold breaches should auto-create alerts."""

    _create_threshold(client, auth_headers, test_site)
    response = client.post(
        "/measurements",
        headers=auth_headers,
        json={"sensor_id": test_sensor.id, "value": 1500.0},
    )
    assert response.status_code == 201
    assert test_db.query(Alert).count() >= 1


def test_resolve_alert(client, auth_headers, test_db, test_sensor, test_site):
    """Resolve route should update alert status."""

    _create_threshold(client, auth_headers, test_site)
    client.post("/measurements", headers=auth_headers, json={"sensor_id": test_sensor.id, "value": 1500.0})
    alert = test_db.query(Alert).first()
    response = client.patch(f"/alerts/{alert.id}/resolve", headers=auth_headers)
    assert response.status_code == 200
    assert response.json()["status"] == "resolved"


def test_acknowledge_alert(client, auth_headers, test_db, test_sensor, test_site):
    """Acknowledge route should update alert status."""

    _create_threshold(client, auth_headers, test_site)
    client.post("/measurements", headers=auth_headers, json={"sensor_id": test_sensor.id, "value": 1500.0})
    alert = test_db.query(Alert).first()
    response = client.patch(f"/alerts/{alert.id}/acknowledge", headers=auth_headers)
    assert response.status_code == 200
    assert response.json()["status"] == "acknowledged"


def test_get_alerts_filter_by_status(client, auth_headers, test_db, test_sensor, test_site):
    """Status filters should split active and resolved alerts."""

    _create_threshold(client, auth_headers, test_site)
    client.post("/measurements", headers=auth_headers, json={"sensor_id": test_sensor.id, "value": 1500.0})
    alert = test_db.query(Alert).first()
    client.patch(f"/alerts/{alert.id}/resolve", headers=auth_headers)

    response = client.get("/alerts?status=resolved", headers=auth_headers)
    assert response.status_code == 200
    assert all(item["status"] == "resolved" for item in response.json())


def test_get_alerts_filter_by_severity(client, auth_headers, test_sensor, test_site):
    """Severity filters should narrow returned alerts."""

    _create_threshold(client, auth_headers, test_site, severity="critical")
    client.post("/measurements", headers=auth_headers, json={"sensor_id": test_sensor.id, "value": 1500.0})
    response = client.get("/alerts?severity=critical", headers=auth_headers)
    assert response.status_code == 200
    assert all(item["severity"] == AlertSeverity.critical.value for item in response.json())


def test_create_threshold(client, auth_headers, test_site):
    """Threshold creation should return 201."""

    response = _create_threshold(client, auth_headers, test_site)
    assert response.status_code == 201


def test_delete_threshold(client, auth_headers, test_site):
    """Threshold deletion should return 204."""

    response = _create_threshold(client, auth_headers, test_site)
    threshold_id = response.json()["id"]
    delete_response = client.delete(f"/thresholds/{threshold_id}", headers=auth_headers)
    assert delete_response.status_code == 204
