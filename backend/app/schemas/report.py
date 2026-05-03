"""Report schemas."""

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict


class ReportCreate(BaseModel):
    """Schema for report generation requests."""

    site_id: int
    report_type: str
    period_start: date
    period_end: date


class ReportRead(BaseModel):
    """Schema for reading reports."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    site_id: int
    report_type: str
    period_start: date
    period_end: date
    file_path: str | None = None
    created_at: datetime
