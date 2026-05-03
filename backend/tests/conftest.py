"""Pytest fixtures for AntiCarbon backend tests."""

import os
from datetime import datetime
from pathlib import Path
import shutil
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

os.environ["ENVIRONMENT"] = "test"
os.environ["DATABASE_URL"] = "sqlite+pysqlite:///:memory:"
os.environ["SECRET_KEY"] = "test-secret-key-with-at-least-32-chars"
os.environ["ACCESS_TOKEN_EXPIRE_MINUTES"] = "30"
os.environ["REFRESH_TOKEN_EXPIRE_DAYS"] = "7"

from app.core.dependencies import get_db
from app.database import Base
from app.main import app
from app.models.device import DeviceStatus, IoTDevice
from app.models.measurement import Measurement
from app.models.sensor import Sensor, SensorType
from app.models.site import Site
from app.models.user import User, UserRole
from app.services.auth_service import get_password_hash
from app.websocket.manager import manager


@pytest.fixture(autouse=True)
def mock_alert_email(monkeypatch):
    """Avoid SMTP side effects during tests."""

    monkeypatch.setattr(
        "app.services.alert_service.send_alert_email",
        lambda alert, to_email: "mocked",
    )


@pytest.fixture()
def test_db():
    """Provide an in-memory database session."""

    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    testing_session_local = sessionmaker(
        autocommit=False,
        autoflush=False,
        expire_on_commit=False,
        bind=engine,
    )
    Base.metadata.create_all(bind=engine)

    db = testing_session_local()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client(test_db):
    """Provide a test client with an overridden database dependency."""

    def override_get_db():
        yield test_db

    app.dependency_overrides[get_db] = override_get_db
    manager.active_connections.clear()
    with TestClient(app) as test_client:
        yield test_client
    manager.active_connections.clear()
    app.dependency_overrides.clear()


@pytest.fixture()
def test_user(test_db):
    """Create and return a test admin user."""

    user = User(
        full_name="Test Admin",
        email="admin@example.com",
        password_hash=get_password_hash("password123"),
        role=UserRole.admin,
        is_active=True,
    )
    test_db.add(user)
    test_db.commit()
    test_db.refresh(user)
    return user


@pytest.fixture()
def auth_headers(client, test_user):
    """Log in through the API and return Authorization headers."""

    response = client.post(
        "/auth/login",
        json={"email": test_user.email, "password": "password123"},
    )
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def test_site(test_db, test_user):
    """Create and return a test site."""

    site = Site(user_id=test_user.id, name="Main Site", address="ENSI Manouba")
    test_db.add(site)
    test_db.commit()
    test_db.refresh(site)
    return site


@pytest.fixture()
def test_device(test_db, test_site):
    """Create and return a test IoT device."""

    device = IoTDevice(
        site_id=test_site.id,
        device_name="ESP32 Unit",
        mac_address="AA:BB:CC:DD:EE:01",
        status=DeviceStatus.online,
        last_seen=datetime.utcnow(),
    )
    test_db.add(device)
    test_db.commit()
    test_db.refresh(device)
    return device


@pytest.fixture()
def test_sensor(test_db, test_device):
    """Create and return a CO2 sensor."""

    sensor = Sensor(
        device_id=test_device.id,
        sensor_type=SensorType.co2,
        unit="ppm",
        min_range=0.0,
        max_range=5000.0,
        is_active=True,
    )
    test_db.add(sensor)
    test_db.commit()
    test_db.refresh(sensor)
    return sensor


@pytest.fixture()
def test_measurement(test_db, test_sensor):
    """Create and return a test measurement."""

    measurement = Measurement(
        sensor_id=test_sensor.id,
        value=450.0,
        measured_at=datetime.utcnow(),
    )
    test_db.add(measurement)
    test_db.commit()
    test_db.refresh(measurement)
    return measurement


@pytest.fixture()
def artifact_dir():
    """Provide a writable per-test directory for model artifacts inside the workspace."""

    path = Path("reports") / "test-artifacts" / uuid4().hex
    path.mkdir(parents=True, exist_ok=True)
    try:
        yield path
    finally:
        shutil.rmtree(path, ignore_errors=True)
