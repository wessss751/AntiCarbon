"""Integration tests for prediction routes."""

from datetime import datetime, timedelta

from app.models.measurement import Measurement
from app.models.sensor import Sensor, SensorType


def _seed_prediction_history(test_db, test_device, test_sensor):
    temp_sensor = Sensor(
        device_id=test_device.id,
        sensor_type=SensorType.temperature,
        unit="C",
        min_range=-20.0,
        max_range=60.0,
        is_active=True,
    )
    hum_sensor = Sensor(
        device_id=test_device.id,
        sensor_type=SensorType.humidity,
        unit="%",
        min_range=0.0,
        max_range=100.0,
        is_active=True,
    )
    test_db.add_all([temp_sensor, hum_sensor])
    test_db.commit()
    test_db.refresh(temp_sensor)
    test_db.refresh(hum_sensor)

    now = datetime.utcnow().replace(minute=0, second=0, microsecond=0)
    for index in range(168):
        measured_at = now - timedelta(hours=168 - index)
        test_db.add_all(
            [
                Measurement(sensor_id=test_sensor.id, value=400.0 + index, measured_at=measured_at),
                Measurement(sensor_id=temp_sensor.id, value=23.0 + (index % 3), measured_at=measured_at),
                Measurement(sensor_id=hum_sensor.id, value=55.0 + (index % 5), measured_at=measured_at),
            ]
        )
    test_db.commit()


def test_trigger_prediction(client, auth_headers, test_db, test_device, test_sensor):
    """Trigger endpoint should save predictions."""

    _seed_prediction_history(test_db, test_device, test_sensor)
    response = client.post(f"/predictions/trigger?sensor_id={test_sensor.id}&horizon=24", headers=auth_headers)
    assert response.status_code == 200
    assert response.json()["predictions_saved"] == 24


def test_get_predictions_by_sensor(client, auth_headers, test_db, test_device, test_sensor):
    """Prediction listing should filter by sensor."""

    _seed_prediction_history(test_db, test_device, test_sensor)
    client.post(f"/predictions/trigger?sensor_id={test_sensor.id}&horizon=24", headers=auth_headers)
    response = client.get(f"/predictions?sensor_id={test_sensor.id}&horizon=24", headers=auth_headers)
    assert response.status_code == 200
    assert all(item["sensor_id"] == test_sensor.id for item in response.json())


def test_get_latest_prediction(client, auth_headers, test_db, test_device, test_sensor):
    """Latest prediction route should return a single prediction."""

    _seed_prediction_history(test_db, test_device, test_sensor)
    client.post(f"/predictions/trigger?sensor_id={test_sensor.id}&horizon=24", headers=auth_headers)
    response = client.get(f"/predictions/latest?sensor_id={test_sensor.id}", headers=auth_headers)
    assert response.status_code == 200
    assert response.json()["sensor_id"] == test_sensor.id


def test_prediction_horizon_respected(client, auth_headers, test_db, test_device, test_sensor):
    """Custom horizons should be respected."""

    _seed_prediction_history(test_db, test_device, test_sensor)
    client.post(f"/predictions/trigger?sensor_id={test_sensor.id}&horizon=6", headers=auth_headers)
    response = client.get(f"/predictions?sensor_id={test_sensor.id}&horizon=6", headers=auth_headers)
    assert response.status_code == 200
    assert len(response.json()) == 6
