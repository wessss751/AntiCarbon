"""CO2 forecasting with Prophet."""

from pathlib import Path
import json

import numpy as np
import pandas as pd
from prophet import Prophet
from prophet.serialize import model_to_json as prophet_model_to_json
from sqlalchemy.orm import Session

from app.config import get_settings
from app.ml.artifacts import load_base_prophet_model
from app.ml.preprocessing import build_context_dataframe
from app.models.prediction import Prediction
from app.models.sensor import SensorType

settings = get_settings()
MODEL_DIR = Path("reports/test-models") if settings.environment == "test" else Path("app/ml/models")
MODEL_DIR.mkdir(parents=True, exist_ok=True)
MIN_LOCAL_HISTORY_HOURS = 24 * 7
MIN_BASE_HISTORY_HOURS = 24


class SimpleProphetFallback:
    """Fallback forecaster used when Prophet cannot fit in the current runtime."""

    def __init__(self) -> None:
        self.df: pd.DataFrame | None = None
        self.regressors: list[str] = []

    def add_regressor(self, name: str) -> None:
        self.regressors.append(name)

    def fit(self, df: pd.DataFrame) -> "SimpleProphetFallback":
        self.df = df.sort_values("ds").reset_index(drop=True)
        return self

    def make_future_dataframe(self, periods: int, freq: str = "h") -> pd.DataFrame:
        if self.df is None or self.df.empty:
            raise ValueError("Fallback model is not fitted")

        history = self.df[["ds"]].copy()
        last_ds = history["ds"].max()
        future_index = pd.date_range(start=last_ds, periods=periods + 1, freq=freq)[1:]
        future = pd.DataFrame({"ds": future_index})
        return pd.concat([history, future], ignore_index=True)

    def predict(self, future: pd.DataFrame) -> pd.DataFrame:
        if self.df is None or self.df.empty:
            raise ValueError("Fallback model is not fitted")

        history = self.df["y"].astype(float).to_numpy()
        history = history[np.isfinite(history)]
        if history.size == 0:
            base = 0.0
            drift = 0.0
            spread = 10.0
        else:
            recent = history[-24:] if history.size >= 24 else history
            base = float(np.median(recent))
            if recent.size >= 2:
                drift = float(np.median(np.diff(recent)))
            else:
                drift = 0.0
            max_drift = max(1.0, abs(base) * 0.05)
            drift = float(np.clip(drift, -max_drift, max_drift))
            spread = float(np.std(recent)) if recent.size >= 2 else 10.0
            spread = max(10.0, spread)
        rows: list[dict] = []
        start_ds = self.df["ds"].max()
        for ds in future["ds"]:
            delta_hours = max((ds - start_ds).total_seconds() / 3600.0, 0.0)
            yhat = max(0.0, base + (drift * delta_hours))
            rows.append(
                {
                    "ds": ds,
                    "yhat": yhat,
                    "yhat_lower": max(0.0, yhat - spread),
                    "yhat_upper": yhat + spread,
                }
            )
        return pd.DataFrame(rows)


def _fit_fallback_model(df: pd.DataFrame) -> SimpleProphetFallback:
    """Fit the lightweight fallback model used in constrained runtimes."""

    fallback_model = SimpleProphetFallback()
    fallback_model.add_regressor("temp")
    fallback_model.add_regressor("hum")
    fallback_model.fit(df)
    return fallback_model


def _get_model_path(sensor_id: int) -> Path:
    return MODEL_DIR / f"carbon_predictor_{sensor_id}.json"


def build_training_dataframe(db: Session, sensor_id: int) -> pd.DataFrame:
    """Build an hourly Prophet-ready training dataframe for one CO2 sensor."""

    sensor, frame = build_context_dataframe(db, sensor_id=sensor_id, hourly=True)
    if sensor.sensor_type != SensorType.co2:
        raise ValueError("Predictions are only available for CO2 sensors")
    if frame.empty:
        raise ValueError("No measurements available for prediction")
    return frame[["ds", "y", "temp", "hum"]]


def train_prophet_model(df: pd.DataFrame) -> Prophet | SimpleProphetFallback:
    """Train Prophet model on dataframe."""

    if settings.environment == "test":
        return _fit_fallback_model(df)

    try:
        if len(df) < 2:
            raise ValueError("Insufficient history for Prophet")
        model = Prophet(daily_seasonality=True, weekly_seasonality=True)
        model.add_regressor("temp")
        model.add_regressor("hum")
        model.fit(df)
        return model
    except Exception:
        return _fit_fallback_model(df)


def predict_next_hours(model: Prophet | SimpleProphetFallback, df: pd.DataFrame, horizon_hours: int) -> pd.DataFrame:
    """Generate a forecast for the next horizon hours."""

    future = model.make_future_dataframe(periods=horizon_hours, freq="h")
    regressors = df[["ds", "temp", "hum"]].copy()
    future = future.merge(regressors, on="ds", how="left")
    last_temp = float(df["temp"].dropna().iloc[-1]) if not df["temp"].dropna().empty else 0.0
    last_hum = float(df["hum"].dropna().iloc[-1]) if not df["hum"].dropna().empty else 0.0
    future["temp"] = future["temp"].ffill().fillna(last_temp)
    future["hum"] = future["hum"].ffill().fillna(last_hum)
    forecast = model.predict(future)
    return forecast.tail(horizon_hours)


def _serialize_model(model: Prophet | SimpleProphetFallback) -> str:
    if isinstance(model, Prophet):
        return prophet_model_to_json(model)
    return json.dumps({"type": "fallback"})


def _calibrate_base_forecast(history_df: pd.DataFrame, history_forecast: pd.DataFrame) -> tuple[float, float]:
    merged = history_df[["ds", "y"]].merge(history_forecast[["ds", "yhat"]], on="ds", how="inner")
    if merged.empty:
        return 1.0, 0.0

    base_values = merged["yhat"].astype(float).to_numpy()
    local_values = merged["y"].astype(float).to_numpy()

    if len(base_values) >= 2 and np.std(base_values) > 1e-6:
        slope, intercept = np.polyfit(base_values, local_values, 1)
        if np.isfinite(slope) and np.isfinite(intercept) and slope > 0:
            return float(slope), float(intercept)

    base_mean = float(np.mean(base_values)) if len(base_values) else 1.0
    local_mean = float(np.mean(local_values)) if len(local_values) else base_mean
    slope = local_mean / base_mean if abs(base_mean) > 1e-6 else 1.0
    intercept = local_mean - (slope * base_mean)
    return (float(slope if slope > 0 else 1.0), float(intercept))


def predict_with_base_model(df: pd.DataFrame, horizon_hours: int) -> pd.DataFrame:
    """Run the pretrained base Prophet model and calibrate it to the local CO2 scale."""

    base_model = load_base_prophet_model()
    if base_model is None:
        raise ValueError("Base Prophet model not available")

    history_features = df[["ds", "temp", "hum"]].copy()
    history_forecast = base_model.predict(history_features)
    slope, intercept = _calibrate_base_forecast(df, history_forecast)

    future = base_model.make_future_dataframe(periods=horizon_hours, freq="h")
    future = future.merge(history_features, on="ds", how="left")
    last_temp = float(df["temp"].dropna().iloc[-1]) if not df["temp"].dropna().empty else 0.0
    last_hum = float(df["hum"].dropna().iloc[-1]) if not df["hum"].dropna().empty else 0.0
    future["temp"] = future["temp"].ffill().fillna(last_temp)
    future["hum"] = future["hum"].ffill().fillna(last_hum)

    forecast = base_model.predict(future).tail(horizon_hours).copy()
    for column in ["yhat", "yhat_lower", "yhat_upper"]:
        forecast[column] = (forecast[column].astype(float) * slope) + intercept

    forecast["yhat_lower"] = forecast[["yhat", "yhat_lower"]].min(axis=1).clip(lower=0.0)
    forecast["yhat_upper"] = forecast[["yhat", "yhat_upper"]].max(axis=1).clip(lower=0.0)
    forecast["yhat"] = forecast["yhat"].clip(lower=0.0)
    return forecast


def run_prediction(db: Session, sensor_id: int, horizon_hours: int = 24) -> list[Prediction]:
    """Train a predictor, save future rows, persist model, and return predictions."""

    df = build_training_dataframe(db, sensor_id)
    model: Prophet | SimpleProphetFallback | None = None
    model_type = "prophet-fallback"

    if len(df) >= MIN_LOCAL_HISTORY_HOURS:
        model = train_prophet_model(df)
        forecast = predict_next_hours(model, df, horizon_hours)
        model_type = "prophet-local" if isinstance(model, Prophet) else "prophet-fallback"
    elif len(df) >= MIN_BASE_HISTORY_HOURS and load_base_prophet_model() is not None:
        forecast = predict_with_base_model(df, horizon_hours)
        model_type = "prophet-base-calibrated"
    else:
        model = train_prophet_model(df)
        forecast = predict_next_hours(model, df, horizon_hours)

    db.query(Prediction).filter(
        Prediction.sensor_id == sensor_id,
        Prediction.horizon_hours == horizon_hours,
    ).delete(synchronize_session=False)

    predictions: list[Prediction] = []
    for row in forecast.itertuples(index=False):
        yhat = float(getattr(row, "yhat"))
        yhat_lower = float(getattr(row, "yhat_lower"))
        yhat_upper = float(getattr(row, "yhat_upper"))
        raw_confidence = (yhat_upper - yhat_lower) / yhat if yhat not in (0, 0.0) else 1.0
        confidence_score = max(0.0, min(1.0, raw_confidence))
        prediction = Prediction(
            sensor_id=sensor_id,
            model_type=model_type,
            predicted_value=yhat,
            predicted_at=getattr(row, "ds"),
            horizon_hours=horizon_hours,
            confidence_score=confidence_score,
        )
        db.add(prediction)
        predictions.append(prediction)

    db.commit()
    for prediction in predictions:
        db.refresh(prediction)

    if model is not None:
        _get_model_path(sensor_id).write_text(_serialize_model(model), encoding="utf-8")
    return predictions
