"""Prediction service module."""

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.ml.predictor import run_prediction
from app.models.device import IoTDevice
from app.models.prediction import Prediction
from app.models.sensor import Sensor, SensorType
from app.models.user import User, UserRole
from app.services.access_service import get_accessible_site_ids, get_sensor_for_user


def list_predictions(db: Session, current_user: User, sensor_id: int | None = None, horizon: int = 24) -> list[Prediction]:
    """List predictions with filters."""

    query = db.query(Prediction).filter(Prediction.horizon_hours == horizon)
    if sensor_id is not None:
        get_sensor_for_user(db, sensor_id, current_user)
        query = query.filter(Prediction.sensor_id == sensor_id)
    elif current_user.role != UserRole.admin:
        accessible_site_ids = get_accessible_site_ids(db, current_user)
        if not accessible_site_ids:
            return []
        query = query.join(Prediction.sensor).join(Sensor.device).filter(IoTDevice.site_id.in_(accessible_site_ids))
    return query.order_by(Prediction.predicted_at.asc()).all()


def trigger_predictions(db: Session, current_user: User | None = None, sensor_id: int | None = None, horizon: int = 24) -> int:
    """Trigger predictions for one or all active CO2 sensors."""

    if sensor_id is not None:
        if current_user is not None:
            get_sensor_for_user(db, sensor_id, current_user)
        try:
            predictions = run_prediction(db, sensor_id=sensor_id, horizon_hours=horizon)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
        return len(predictions)

    query = db.query(Sensor).filter(Sensor.sensor_type == SensorType.co2, Sensor.is_active.is_(True))
    if current_user is not None and current_user.role != UserRole.admin:
        accessible_site_ids = get_accessible_site_ids(db, current_user)
        if not accessible_site_ids:
            return 0
        query = query.join(Sensor.device).filter(IoTDevice.site_id.in_(accessible_site_ids))
    sensors = query.order_by(Sensor.id.asc()).all()

    total = 0
    for sensor in sensors:
        try:
            total += len(run_prediction(db, sensor_id=sensor.id, horizon_hours=horizon))
        except ValueError:
            continue
    return total


def get_latest_prediction(db: Session, sensor_id: int, current_user: User) -> Prediction:
    """Return the latest prediction row for a sensor."""

    get_sensor_for_user(db, sensor_id, current_user)
    prediction = (
        db.query(Prediction)
        .filter(Prediction.sensor_id == sensor_id)
        .order_by(Prediction.predicted_at.desc())
        .first()
    )
    if prediction is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prediction not found")
    return prediction
