"""Integration tests for measurements routes."""

from datetime import datetime, timedelta

from app.models.measurement import Measurement
from app.models.sensor import Sensor, SensorType


def test_get_measurements_empty(client, auth_headers, test_sensor):
    """Empty histories should return an empty list."""

    response = client.get(f"/measurements?sensor_id={test_sensor.id}", headers=auth_headers)
    assert response.status_code == 200
    assert response.json() == []


def test_get_measurements_with_data(client, auth_headers, test_sensor):
    """Inserted measurements should be returned."""

    for index in range(5):
        client.post(
            "/measurements",
            headers=auth_headers,
            json={
                "sensor_id": test_sensor.id,
                "value": 450.0 + index,
                "measured_at": (datetime.utcnow() - timedelta(minutes=index)).isoformat(),
            },
        )
    response = client.get(f"/measurements?sensor_id={test_sensor.id}", headers=auth_headers)
    assert response.status_code == 200
    assert len(response.json()) == 5


def test_get_measurements_date_filter(client, auth_headers, test_sensor):
    """Date filters should return the correct subset."""

    now = datetime.utcnow()
    client.post(
        "/measurements",
        headers=auth_headers,
        json={"sensor_id": test_sensor.id, "value": 400.0, "measured_at": (now - timedelta(days=2)).isoformat()},
    )
    client.post(
        "/measurements",
        headers=auth_headers,
        json={"sensor_id": test_sensor.id, "value": 500.0, "measured_at": now.isoformat()},
    )
    response = client.get(
        f"/measurements?sensor_id={test_sensor.id}&from={(now - timedelta(hours=1)).isoformat()}&to={(now + timedelta(hours=1)).isoformat()}",
        headers=auth_headers,
    )
    assert response.status_code == 200
    assert len(response.json()) == 1


def test_get_measurements_limit(client, auth_headers, test_sensor):
    """Limit should cap the number of returned rows."""

    for index in range(5):
        client.post(
            "/measurements",
            headers=auth_headers,
            json={"sensor_id": test_sensor.id, "value": 460.0 + index},
        )
    response = client.get(f"/measurements?sensor_id={test_sensor.id}&limit=2", headers=auth_headers)
    assert response.status_code == 200
    assert len(response.json()) == 2


def test_get_latest_measurements(client, auth_headers, test_db, test_device, test_sensor):
    """Latest endpoint should return the latest measurement per sensor."""

    temp_sensor = Sensor(
        device_id=test_device.id,
        sensor_type=SensorType.temperature,
        unit="C",
        min_range=-20.0,
        max_range=60.0,
        is_active=True,
    )
    test_db.add(temp_sensor)
    test_db.commit()
    test_db.refresh(temp_sensor)

    client.post("/measurements", headers=auth_headers, json={"sensor_id": test_sensor.id, "value": 450.0})
    client.post("/measurements", headers=auth_headers, json={"sensor_id": temp_sensor.id, "value": 25.0})

    response = client.get(f"/measurements/latest?device_id={test_device.id}", headers=auth_headers)
    assert response.status_code == 200
    assert len(response.json()) == 2


def test_export_csv(client, auth_headers, test_sensor):
    """CSV export should return a CSV file response."""

    client.post("/measurements", headers=auth_headers, json={"sensor_id": test_sensor.id, "value": 470.0})
    response = client.get(f"/measurements/export?sensor_id={test_sensor.id}&format=csv", headers=auth_headers)
    assert response.status_code == 200
    assert "text/csv" in response.headers.get("content-type", "")
