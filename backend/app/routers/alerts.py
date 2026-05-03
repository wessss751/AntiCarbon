"""Alerts and thresholds router."""

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db, role_required
from app.models.alert import AlertStatus
from app.models.alert_threshold import AlertSeverity
from app.models.user import User
from app.schemas.alert import AlertRead, AlertThresholdCreate, AlertThresholdRead, AlertThresholdUpdate
from app.services.alert_service import (
    acknowledge_alert,
    create_threshold,
    delete_threshold,
    list_alerts,
    list_thresholds,
    resolve_alert,
    update_threshold,
)

router = APIRouter(tags=["alerts"])


@router.get("/alerts", response_model=list[AlertRead])
async def get_alerts(
    status_filter: AlertStatus | None = Query(default=None, alias="status"),
    severity: AlertSeverity | None = Query(default=None),
    site_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[AlertRead]:
    """List alerts with filters."""

    alerts = list_alerts(db, current_user, status_filter=status_filter, severity=severity, site_id=site_id)
    return [AlertRead.model_validate(alert) for alert in alerts]


@router.patch("/alerts/{alert_id}/resolve", response_model=AlertRead)
async def resolve_alert_route(
    alert_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AlertRead:
    """Resolve an alert."""

    return AlertRead.model_validate(resolve_alert(db, alert_id, current_user))


@router.patch("/alerts/{alert_id}/acknowledge", response_model=AlertRead)
async def acknowledge_alert_route(
    alert_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AlertRead:
    """Acknowledge an alert."""

    return AlertRead.model_validate(acknowledge_alert(db, alert_id, current_user))


@router.get("/thresholds", response_model=list[AlertThresholdRead])
async def get_thresholds(
    site_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[AlertThresholdRead]:
    """List thresholds."""

    thresholds = list_thresholds(db, current_user, site_id=site_id)
    return [AlertThresholdRead.model_validate(threshold) for threshold in thresholds]


@router.post("/thresholds", response_model=AlertThresholdRead, status_code=status.HTTP_201_CREATED)
async def post_threshold(
    payload: AlertThresholdCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(role_required(["admin", "env_manager"])),
) -> AlertThresholdRead:
    """Create a threshold."""

    return AlertThresholdRead.model_validate(create_threshold(db, payload.model_dump(), current_user))


@router.patch("/thresholds/{threshold_id}", response_model=AlertThresholdRead)
async def patch_threshold(
    threshold_id: int,
    payload: AlertThresholdUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(role_required(["admin", "env_manager"])),
) -> AlertThresholdRead:
    """Update a threshold."""

    return AlertThresholdRead.model_validate(
        update_threshold(db, threshold_id, payload.model_dump(exclude_none=True), current_user)
    )


@router.delete("/thresholds/{threshold_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_threshold(
    threshold_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(role_required(["admin", "env_manager"])),
) -> Response:
    """Delete a threshold."""

    delete_threshold(db, threshold_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
