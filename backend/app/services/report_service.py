"""Report generation service module."""

import csv
from datetime import datetime, time, timedelta
from pathlib import Path

from fastapi import HTTPException, status
from fpdf import FPDF
from sqlalchemy.orm import Session

from app.models.measurement import Measurement
from app.models.report import Report
from app.models.sensor import Sensor
from app.models.user import User, UserRole
from app.services.access_service import get_accessible_site_ids, get_report_for_user, get_site_for_user

REPORT_DIR = Path("reports")
REPORT_DIR.mkdir(exist_ok=True)


def _period_bounds(report: Report) -> tuple[datetime, datetime]:
    start = datetime.combine(report.period_start, time.min)
    end = datetime.combine(report.period_end + timedelta(days=1), time.min)
    return start, end


def _report_rows(db: Session, report: Report):
    start, end = _period_bounds(report)
    return (
        db.query(Measurement, Sensor)
        .join(Sensor, Measurement.sensor_id == Sensor.id)
        .join(Sensor.device)
        .filter(
            Sensor.device.has(site_id=report.site_id),
            Measurement.measured_at >= start,
            Measurement.measured_at < end,
        )
        .order_by(Measurement.measured_at.asc())
        .all()
    )


def generate_csv_report(db: Session, report: Report) -> Path:
    """Generate CSV report for a site and period."""

    file_path = REPORT_DIR / f"report_{report.id}.csv"
    rows = _report_rows(db, report)

    with file_path.open("w", newline="", encoding="utf-8") as csv_file:
        writer = csv.writer(csv_file)
        writer.writerow(["measurement_id", "sensor_type", "value", "measured_at"])
        for measurement, sensor in rows:
            writer.writerow(
                [
                    measurement.id,
                    sensor.sensor_type.value,
                    measurement.value,
                    measurement.measured_at.isoformat(),
                ]
            )

    return file_path


def generate_pdf_report(db: Session, report: Report) -> Path:
    """Generate PDF summary report for a site and period."""

    file_path = REPORT_DIR / f"report_{report.id}.pdf"
    rows = _report_rows(db, report)

    pdf = FPDF()
    pdf.add_page()
    pdf.set_font("Helvetica", size=14)
    pdf.cell(0, 10, "AntiCarbon Emissions Report", ln=True)
    pdf.set_font("Helvetica", size=11)
    pdf.cell(0, 8, f"Site ID: {report.site_id}", ln=True)
    pdf.cell(0, 8, f"Period: {report.period_start} -> {report.period_end}", ln=True)
    pdf.cell(0, 8, f"Total measurements: {len(rows)}", ln=True)
    pdf.output(str(file_path))
    return file_path


def generate_report_file(db: Session, report: Report) -> Path:
    """Generate report file based on report type."""

    report_type = report.report_type.lower()
    if report_type == "csv":
        return generate_csv_report(db, report)
    return generate_pdf_report(db, report)


def list_reports(db: Session, current_user: User, site_id: int | None = None) -> list[Report]:
    """List reports with optional site filtering."""

    query = db.query(Report)
    if site_id is not None:
        get_site_for_user(db, site_id, current_user)
        query = query.filter(Report.site_id == site_id)
    elif current_user.role != UserRole.admin:
        accessible_site_ids = get_accessible_site_ids(db, current_user)
        if not accessible_site_ids:
            return []
        query = query.filter(Report.site_id.in_(accessible_site_ids))
    return query.order_by(Report.created_at.desc()).all()


def create_report(db: Session, current_user: User, report_data: dict) -> Report:
    """Create and generate a report."""

    get_site_for_user(db, report_data["site_id"], current_user)
    report = Report(user_id=current_user.id, file_path=None, **report_data)
    db.add(report)
    db.commit()
    db.refresh(report)

    file_path = generate_report_file(db, report)
    report.file_path = str(file_path)
    db.commit()
    db.refresh(report)
    return report


def get_report_or_404(db: Session, report_id: int) -> Report:
    """Return a report or raise 404."""

    report = db.query(Report).filter(Report.id == report_id).first()
    if report is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")
    return report


def get_report_download_path(db: Session, report_id: int, current_user: User) -> Path:
    """Return an existing report file path or raise 404."""

    report = get_report_for_user(db, report_id, current_user)
    if not report.file_path:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report file missing")

    path = Path(report.file_path)
    if not path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report file missing")
    return path
