"""APScheduler jobs for periodic backend tasks."""

from datetime import date, timedelta

from apscheduler.schedulers.background import BackgroundScheduler

from app.database import SessionLocal
from app.ml.anomaly import run_anomaly_detection
from app.models.report import Report
from app.models.sensor import Sensor, SensorType
from app.models.site import Site
from app.models.user import User, UserRole
from app.services.prediction_service import trigger_predictions
from app.services.report_service import generate_report_file

scheduler = BackgroundScheduler()


def retrain_models_job() -> None:
    """Retrain forecasting and anomaly models every 24 hours."""

    db = SessionLocal()
    try:
        trigger_predictions(db, horizon=24)
        sensors = (
            db.query(Sensor)
            .filter(Sensor.sensor_type == SensorType.co2, Sensor.is_active.is_(True))
            .order_by(Sensor.id.asc())
            .all()
        )
        for sensor in sensors:
            run_anomaly_detection(db, sensor.id)
        db.commit()
    finally:
        db.close()


def daily_report_job() -> None:
    """Generate daily reports for all sites at midnight."""

    db = SessionLocal()
    try:
        admin = db.query(User).filter(User.role == UserRole.admin).first()
        if admin is None:
            return

        today = date.today()
        for site in db.query(Site).order_by(Site.id.asc()).all():
            report = Report(
                user_id=admin.id,
                site_id=site.id,
                report_type="pdf",
                period_start=today - timedelta(days=1),
                period_end=today,
                file_path=None,
            )
            db.add(report)
            db.commit()
            db.refresh(report)
            report.file_path = str(generate_report_file(db, report))
            db.commit()
    finally:
        db.close()


def start_scheduler() -> None:
    """Start all recurring jobs if scheduler is not running."""

    if scheduler.running:
        return

    scheduler.add_job(retrain_models_job, "interval", hours=24, id="retrain_models", replace_existing=True)
    scheduler.add_job(daily_report_job, "cron", hour=0, minute=0, id="daily_report", replace_existing=True)
    scheduler.start()


def stop_scheduler() -> None:
    """Stop scheduler when application shuts down."""

    if scheduler.running:
        scheduler.shutdown(wait=False)
