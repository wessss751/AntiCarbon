"""Helpers for pretrained AI artifacts and shared ML configuration."""

from __future__ import annotations

from functools import lru_cache
import json
from pathlib import Path
import warnings

import joblib
from prophet import Prophet
from prophet.serialize import model_from_json
from sklearn.ensemble import IsolationForest
from sklearn.exceptions import InconsistentVersionWarning

ML_DIR = Path(__file__).resolve().parent
PRETRAINED_DIR = ML_DIR / "pretrained"
PRETRAINED_DIR.mkdir(parents=True, exist_ok=True)

BASE_PROPHET_PATH = PRETRAINED_DIR / "carbon_predictor_base.json"
BASE_ISOLATION_FOREST_PATH = PRETRAINED_DIR / "isolation_forest_base.pkl"
METADATA_PATH = PRETRAINED_DIR / "metadata.json"
PREPROCESSING_CONFIG_PATH = PRETRAINED_DIR / "preprocessing_config.json"

DEFAULT_PROPHET_METRICS = {"mae": None, "rmse": None}
DEFAULT_ISOLATION_FOREST_CONFIG = {
    "contamination": 0.03,
    "n_estimators": 200,
    "random_state": 42,
}
DEFAULT_PREPROCESSING_CONFIG = {
    "timestamp_column": "ds",
    "feature_names": ["y", "temp", "hum", "hour", "day_of_week"],
    "fill_values": {
        "y": 400.0,
        "temp": 23.0,
        "hum": 50.0,
        "hour": 0.0,
        "day_of_week": 0.0,
    },
    "aggregation_frequency": "h",
}


@lru_cache(maxsize=1)
def load_metadata() -> dict:
    """Load artifact metadata when available."""

    if not METADATA_PATH.exists():
        return {
            "dataset_name": "unknown",
            "prophet_metrics": DEFAULT_PROPHET_METRICS,
            "isolation_forest": DEFAULT_ISOLATION_FOREST_CONFIG,
        }

    metadata = json.loads(METADATA_PATH.read_text(encoding="utf-8"))
    metadata.setdefault("prophet_metrics", DEFAULT_PROPHET_METRICS.copy())
    metadata.setdefault("isolation_forest", DEFAULT_ISOLATION_FOREST_CONFIG.copy())
    return metadata


@lru_cache(maxsize=1)
def load_preprocessing_config() -> dict:
    """Load preprocessing config for local model preparation."""

    if not PREPROCESSING_CONFIG_PATH.exists():
        return DEFAULT_PREPROCESSING_CONFIG.copy()

    config = json.loads(PREPROCESSING_CONFIG_PATH.read_text(encoding="utf-8"))
    merged = DEFAULT_PREPROCESSING_CONFIG.copy()
    merged.update(config)
    merged["fill_values"] = {
        **DEFAULT_PREPROCESSING_CONFIG["fill_values"],
        **config.get("fill_values", {}),
    }
    return merged


@lru_cache(maxsize=1)
def load_base_prophet_model() -> Prophet | None:
    """Load the pretrained Prophet model if it exists."""

    if not BASE_PROPHET_PATH.exists():
        return None
    return model_from_json(BASE_PROPHET_PATH.read_text(encoding="utf-8"))


@lru_cache(maxsize=1)
def load_base_isolation_forest() -> IsolationForest | None:
    """Load the pretrained Isolation Forest model if it exists."""

    if not BASE_ISOLATION_FOREST_PATH.exists():
        return None

    with warnings.catch_warnings():
        warnings.simplefilter("ignore", InconsistentVersionWarning)
        return joblib.load(BASE_ISOLATION_FOREST_PATH)
