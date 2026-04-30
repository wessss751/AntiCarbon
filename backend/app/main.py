"""FastAPI application entrypoint."""

import asyncio
from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import Base, engine
from app.ml.scheduler import start_scheduler, stop_scheduler
from app.mqtt.client import start_mqtt_client
from app.routers import alerts, auth, devices, measurements, predictions, reports, sensors, sites, users
from app.websocket.manager import manager

settings = get_settings()
logger = logging.getLogger(__name__)
mqtt_client = None


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Manage startup and shutdown resources."""

    global mqtt_client
    Base.metadata.create_all(bind=engine)
    manager.bind_loop(asyncio.get_running_loop())
    if settings.environment != "test":
        try:
            start_scheduler()
        except Exception:
            logger.exception("Scheduler startup failed")

        if settings.mqtt_enabled:
            try:
                mqtt_client = start_mqtt_client()
            except Exception:
                logger.exception("MQTT client startup failed")
    yield
    if settings.environment != "test":
        if mqtt_client is not None:
            mqtt_client.disconnect()
            mqtt_client.loop_stop()
        stop_scheduler()


app = FastAPI(title=settings.app_name, version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=settings.cors_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(sites.router)
app.include_router(devices.router)
app.include_router(sensors.router)
app.include_router(measurements.router)
app.include_router(alerts.router)
app.include_router(predictions.router)
app.include_router(reports.router)


@app.get("/health")
async def healthcheck() -> dict:
    """Simple health endpoint."""

    return {
        "status": "ok",
        "environment": settings.environment,
        "mqtt_enabled": settings.mqtt_enabled,
    }


@app.websocket("/ws/live/{device_id}")
async def websocket_endpoint(websocket: WebSocket, device_id: str) -> None:
    """Register a live websocket for one device and keep the connection open."""

    await manager.connect(websocket, device_id)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        await manager.disconnect(websocket, device_id)
