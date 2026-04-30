"""Reports router."""

from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.dependencies import get_db, role_required
from app.models.user import User
from app.schemas.report import ReportCreate, ReportRead
from app.services.report_service import create_report, get_report_download_path, list_reports

router = APIRouter(prefix="/reports", tags=["reports"])


@router.get("", response_model=list[ReportRead])
async def get_reports(
    site_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(role_required(["admin", "env_manager", "site_manager"])),
) -> list[ReportRead]:
    """List reports with optional site filtering."""

    return [ReportRead.model_validate(report) for report in list_reports(db, current_user, site_id)]


@router.post("/generate", response_model=ReportRead, status_code=status.HTTP_201_CREATED)
async def generate_report(
    payload: ReportCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(role_required(["admin", "env_manager", "site_manager"])),
) -> ReportRead:
    """Generate a report and persist metadata."""

    return ReportRead.model_validate(create_report(db, current_user, payload.model_dump()))


@router.get("/{report_id}/download")
async def download_report(
    report_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(role_required(["admin", "env_manager", "site_manager"])),
) -> FileResponse:
    """Download a generated report file."""

    path = get_report_download_path(db, report_id, current_user)
    return FileResponse(path, filename=path.name)
