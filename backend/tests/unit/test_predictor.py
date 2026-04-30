"""Unit tests for Prophet predictor."""

from datetime import datetime, timedelta

from app.ml.predictor import run_prediction
from app.models.measurement import Measurement
from app.models.prediction import Prediction
from app.models.sensor import Sensor, SensorType


def _seed_prediction_history(test_db, device_id: int):
    co2_sensor = Sensor(
        device_id=device_id,
        sensor_type=SensorType.co2,
        unit="ppm",
        min_range=0.0,
        max_range=5000.0,
        is_active=True,
    )
    temp_sensor = Sensor(
        device_id=device_id,
        sensor_type=SensorType.temperature,
        unit="C",
        min_range=-20.0,
        max_range=60.0,
        is_active=True,
    )
    hum_sensor = Sensor(
        device_id=device_id,
        sensor_type=SensorType.humidity,
        unit="%",
        min_range=0.0,
        max_range=100.0,
        is_active=True,
    )
    test_db.add_all([co2_sensor, temp_sensor, hum_sensor])
    test_db.commit()
    test_db.refresh(co2_sensor)
    test_db.refresh(temp_sensor)
    test_db.refresh(hum_sensor)

    now = datetime.utcnow().replace(minute=0, second=0, microsecond=0)
    for index in range(168):
        measured_at = now - timedelta(hours=168 - index)
        test_db.add_all(
            [
                Measurement(sensor_id=co2_sensor.id, value=420.0 + index, measured_at=measured_at),
                Measurement(sensor_id=temp_sensor.id, value=22.0 + (index % 5), measured_at=measured_at),
                Measurement(sensor_id=hum_sensor.id, value=55.0 + (index % 7), measured_at=measured_at),
            ]
        )
    test_db.commit()
    return co2_sensor


def test_prophet_trains_on_mock_data(test_db, test_device, artifact_dir, monkeypatch):
    """Seven days of hourly mock data should produce a forecast without errors."""

    monkeypatch.setattr("app.ml.predictor.MODEL_DIR", artifact_dir)
    monkeypatch.setattr(
        "app.ml.predictor._get_model_path",
        lambda sensor_id: artifact_dir / f"carbon_predictor_{sensor_id}.json",
    )
    sensor = _seed_prediction_history(test_db, test_device.id)
    predictions = run_prediction(test_db, sensor.id, horizon_hours=24)
    assert len(predictions) == 24


def test_forecast_returns_correct_rows(test_db, test_device, artifact_dir, monkeypatch):
    """Forecast row count should match the requested horizon."""

    monkeypatch.setattr("app.ml.predictor.MODEL_DIR", artifact_dir)
    monkeypatch.setattr(
        "app.ml.predictor._get_model_path",
        lambda sensor_id: artifact_dir / f"carbon_predictor_{sensor_id}.json",
    )
    sensor = _seed_prediction_history(test_db, test_device.id)
    predictions = run_prediction(test_db, sensor.id, horizon_hours=24)
    assert len(predictions) == 24


def test_confidence_score_between_0_and_1(test_db, test_device, artifact_dir, monkeypatch):
    """Confidence scores should remain normalized."""

    monkeypatch.setattr("app.ml.predictor.MODEL_DIR", artifact_dir)
    monkeypatch.setattr(
        "app.ml.predictor._get_model_path",
        lambda sensor_id: artifact_dir / f"carbon_predictor_{sensor_id}.json",
    )
    sensor = _seed_prediction_history(test_db, test_device.id)
    predictions = run_prediction(test_db, sensor.id, horizon_hours=24)
    assert all(0.0 <= prediction.confidence_score <= 1.0 for prediction in predictions)


def test_predictions_saved_to_db(test_db, test_device, artifact_dir, monkeypatch):
    """Saved predictions count should match the horizon."""

    monkeypatch.setattr("app.ml.predictor.MODEL_DIR", artifact_dir)
    monkeypatch.setattr(
        "app.ml.predictor._get_model_path",
        lambda sensor_id: artifact_dir / f"carbon_predictor_{sensor_id}.json",
    )
    sensor = _seed_prediction_history(test_db, test_device.id)
    run_prediction(test_db, sensor.id, horizon_hours=24)
    assert test_db.query(Prediction).filter(Prediction.sensor_id == sensor.id).count() == 24
