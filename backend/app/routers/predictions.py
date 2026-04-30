"""Predictions router."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.dependencies import get_db, role_required
from app.models.user import User
from app.schemas.prediction import PredictionRead, PredictionTriggerResponse
from app.services.prediction_service import get_latest_prediction, list_predictions, trigger_predictions

router = APIRouter(prefix="/predictions", tags=["predictions"])


@router.get("", response_model=list[PredictionRead])
async def get_predictions(
    sensor_id: int | None = Query(default=None),
    horizon: int = Query(default=24, ge=1, le=168),
    db: Session = Depends(get_db),
    current_user: User = Depends(role_required(["admin", "env_manager", "analyst"])),
) -> list[PredictionRead]:
    """List predictions with optional filters."""

    rows = list_predictions(db, current_user, sensor_id=sensor_id, horizon=horizon)
    return [PredictionRead.model_validate(row) for row in rows]


@router.post("/trigger", response_model=PredictionTriggerResponse)
async def trigger_prediction_route(
    sensor_id: int | None = Query(default=None),
    horizon: int = Query(default=24, ge=1, le=168),
    db: Session = Depends(get_db),
    current_user: User = Depends(role_required(["admin", "env_manager", "analyst"])),
) -> PredictionTriggerResponse:
    """Manually trigger prediction generation."""

    predictions_saved = trigger_predictions(db, current_user, sensor_id=sensor_id, horizon=horizon)
    return PredictionTriggerResponse(
        message="Predictions generated successfully",
        predictions_saved=predictions_saved,
    )


@router.get("/latest", response_model=PredictionRead)
async def latest_prediction(
    sensor_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(role_required(["admin", "env_manager", "analyst"])),
) -> PredictionRead:
    """Return the most recent prediction row for one sensor."""

    return PredictionRead.model_validate(get_latest_prediction(db, sensor_id, current_user))
