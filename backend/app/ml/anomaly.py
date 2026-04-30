"""Anomaly detection module using Isolation Forest."""

from datetime import timedelta
from pathlib import Path

import joblib
import numpy as np
from sklearn.ensemble import IsolationForest
from sqlalchemy.orm import Session

from app.config import get_settings
from app.ml.artifacts import load_metadata
from app.ml.preprocessing import build_context_dataframe, utc_now_naive
from app.models.measurement import Measurement

settings = get_settings()
MODEL_DIR = Path("reports/test-models") if settings.environment == "test" else Path("app/ml/models")
MODEL_DIR.mkdir(parents=True, exist_ok=True)
MIN_LOCAL_ANOMALY_SAMPLES = 100


def get_model_path(sensor_id: int) -> Path:
    """Return the model path for one sensor."""

    return MODEL_DIR / f"isolation_forest_{sensor_id}.pkl"


def _recent_measurements(db: Session, sensor_id: int, days: int = 30) -> list[Measurement]:
    since = utc_now_naive() - timedelta(days=days)
    return (
        db.query(Measurement)
        .filter(Measurement.sensor_id == sensor_id, Measurement.measured_at >= since)
        .order_by(Measurement.measured_at.asc())
        .all()
    )


def _build_feature_matrix(db: Session, sensor_id: int, rows: list[Measurement]) -> np.ndarray:
    """Build the contextual feature matrix for anomaly detection."""

    if not rows:
        return np.empty((0, 5))

    _, frame = build_context_dataframe(db, sensor_id=sensor_id, rows=rows, hourly=False)
    return frame[["y", "temp", "hum", "hour", "day_of_week"]].to_numpy(dtype=float)


def _iqr_outlier_flags(values: np.ndarray, multiplier: float = 3.0) -> np.ndarray:
    """Return boolean flags for values outside robust IQR bounds."""

    if values.size < 4:
        return np.zeros_like(values, dtype=bool)

    q1, q3 = np.percentile(values, [25, 75])
    iqr = max(q3 - q1, 1e-6)
    lower_bound = q1 - (multiplier * iqr)
    upper_bound = q3 + (multiplier * iqr)
    return (values < lower_bound) | (values > upper_bound)


def run_anomaly_detection(db: Session, sensor_id: int) -> int:
    """Train Isolation Forest on the last 30 days of measurements for one sensor."""

    rows = _recent_measurements(db, sensor_id=sensor_id, days=30)
    if not rows:
        return 0

    training_matrix = _build_feature_matrix(db, sensor_id=sensor_id, rows=rows)
    actual_values = np.array([float(row.value) for row in rows], dtype=float)
    predictions = np.ones(len(rows), dtype=int)
    scores = np.zeros(len(rows), dtype=float)

    if len(rows) >= MIN_LOCAL_ANOMALY_SAMPLES:
        model_config = load_metadata().get("isolation_forest", {})
        model = IsolationForest(
            n_estimators=int(model_config.get("n_estimators", 200)),
            contamination=float(model_config.get("contamination", 0.03)),
            random_state=int(model_config.get("random_state", 42)),
        )
        model.fit(training_matrix)
        predictions = model.predict(training_matrix)
        scores = model.score_samples(training_matrix)
        joblib.dump(model, get_model_path(sensor_id))

    iqr_flags = _iqr_outlier_flags(actual_values)

    anomaly_count = 0
    for measurement, prediction, score, iqr_flag in zip(rows, predictions, scores, iqr_flags, strict=False):
        measurement.is_anomaly = bool(prediction == -1 or iqr_flag)
        measurement.anomaly_score = float(score)
        anomaly_count += int(measurement.is_anomaly)

    db.flush()
    return anomaly_count


def score_new_measurement(db: Session, measurement: Measurement, sensor_id: int):
    """Score a single measurement with an existing model or train a new one first."""

    feature_matrix = _build_feature_matrix(db, sensor_id=sensor_id, rows=[measurement])
    expected_features = feature_matrix.shape[1] if feature_matrix.ndim == 2 else 1
    model_path = get_model_path(sensor_id)
    model: IsolationForest | None = None

    if model_path.exists():
        loaded_model: IsolationForest = joblib.load(model_path)
        if getattr(loaded_model, "n_features_in_", expected_features) == expected_features:
            model = loaded_model
        else:
            model_path.unlink(missing_ok=True)

    if model is None:
        history_rows = _recent_measurements(db, sensor_id=sensor_id, days=30)
        if len(history_rows) >= MIN_LOCAL_ANOMALY_SAMPLES:
            run_anomaly_detection(db, sensor_id)
        if model_path.exists():
            model = joblib.load(model_path)
        else:
            history_values = np.array(
                [float(row.value) for row in history_rows if row.id != measurement.id],
                dtype=float,
            )
            iqr_flag = bool(_iqr_outlier_flags(np.append(history_values, float(measurement.value)))[-1])
            measurement.is_anomaly = iqr_flag
            measurement.anomaly_score = 0.0
            db.flush()
            return measurement

    prediction = model.predict(feature_matrix)[0]
    score = model.score_samples(feature_matrix)[0]
    history_values = np.array(
        [
            float(row.value)
            for row in _recent_measurements(db, sensor_id=sensor_id, days=30)
            if row.id != measurement.id
        ],
        dtype=float,
    )
    iqr_flag = bool(_iqr_outlier_flags(np.append(history_values, float(measurement.value)))[-1])
    measurement.is_anomaly = bool(prediction == -1 or iqr_flag)
    measurement.anomaly_score = float(score)
    db.flush()
    return measurement
