"""Unit tests for anomaly module."""

from datetime import datetime, timedelta

import joblib

from app.ml.anomaly import run_anomaly_detection, score_new_measurement
from app.models.measurement import Measurement


def _seed_measurements(test_db, sensor_id: int, count: int = 100):
    now = datetime.utcnow()
    for index in range(count):
        test_db.add(
            Measurement(
                sensor_id=sensor_id,
                value=450.0 + (index % 10),
                measured_at=now - timedelta(hours=count - index),
            )
        )
    test_db.commit()


def test_isolation_forest_trains(test_db, test_sensor, artifact_dir, monkeypatch):
    """Isolation Forest should fit without errors on mock data."""

    monkeypatch.setattr(
        "app.ml.anomaly.get_model_path",
        lambda sensor_id: artifact_dir / f"isolation_forest_{sensor_id}.pkl",
    )
    _seed_measurements(test_db, test_sensor.id, count=100)
    anomaly_count = run_anomaly_detection(test_db, test_sensor.id)
    assert isinstance(anomaly_count, int)


def test_anomaly_flag_is_boolean(test_db, test_sensor, artifact_dir, monkeypatch):
    """Scored measurements should expose boolean flags."""

    monkeypatch.setattr(
        "app.ml.anomaly.get_model_path",
        lambda sensor_id: artifact_dir / f"isolation_forest_{sensor_id}.pkl",
    )
    _seed_measurements(test_db, test_sensor.id, count=100)
    run_anomaly_detection(test_db, test_sensor.id)
    measurement = Measurement(sensor_id=test_sensor.id, value=9999.0, measured_at=datetime.utcnow())
    test_db.add(measurement)
    test_db.commit()
    test_db.refresh(measurement)
    scored = score_new_measurement(test_db, measurement, test_sensor.id)
    assert isinstance(scored.is_anomaly, bool)


def test_model_saves_and_loads(test_db, test_sensor, artifact_dir, monkeypatch):
    """Saved anomaly models should be loadable from disk."""

    monkeypatch.setattr(
        "app.ml.anomaly.get_model_path",
        lambda sensor_id: artifact_dir / f"isolation_forest_{sensor_id}.pkl",
    )
    _seed_measurements(test_db, test_sensor.id, count=100)
    run_anomaly_detection(test_db, test_sensor.id)
    model_path = artifact_dir / f"isolation_forest_{test_sensor.id}.pkl"
    loaded_model = joblib.load(model_path)
    sample_score = loaded_model.score_samples([[450.0, 23.0, 50.0, 12.0, 2.0]])[0]
    assert isinstance(float(sample_score), float)


def test_injected_spike_detected(test_db, test_sensor, artifact_dir, monkeypatch):
    """An obvious spike should be flagged as an anomaly."""

    monkeypatch.setattr(
        "app.ml.anomaly.get_model_path",
        lambda sensor_id: artifact_dir / f"isolation_forest_{sensor_id}.pkl",
    )
    _seed_measurements(test_db, test_sensor.id, count=100)
    run_anomaly_detection(test_db, test_sensor.id)
    spike = Measurement(sensor_id=test_sensor.id, value=99999.0, measured_at=datetime.utcnow())
    test_db.add(spike)
    test_db.commit()
    test_db.refresh(spike)
    scored = score_new_measurement(test_db, spike, test_sensor.id)
    assert scored.is_anomaly is True
