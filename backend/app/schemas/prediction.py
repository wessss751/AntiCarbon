"""Prediction schemas."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class PredictionRead(BaseModel):
    """Schema for reading predictions."""

    model_config = ConfigDict(from_attributes=True, protected_namespaces=())

    id: int
    sensor_id: int
    model_type: str
    predicted_value: float
    predicted_at: datetime
    horizon_hours: int
    confidence_score: float


class PredictionTriggerResponse(BaseModel):
    """Schema for manual prediction trigger response."""

    message: str
    predictions_saved: int
