"""MQTT client for ESP32 data ingestion."""

from datetime import UTC, datetime
import json
import logging
import threading

import paho.mqtt.client as mqtt

from app.config import get_settings
from app.database import SessionLocal
from app.ml.anomaly import score_new_measurement
from app.ml.preprocessing import utc_now_naive
from app.models.device import DeviceStatus, IoTDevice
from app.models.measurement import Measurement
from app.models.sensor import Sensor, SensorType
from app.schemas.measurement import MQTTMeasurementPayload
from app.services.alert_service import check_and_create_alert
from app.websocket.manager import manager

settings = get_settings()
logger = logging.getLogger(__name__)

SENSOR_FIELD_MAP = {
    "co2": SensorType.co2,
    "temperature": SensorType.temperature,
    "humidity": SensorType.humidity,
}


def _parse_topic(topic: str) -> str | None:
    """Extract MAC address from topic pattern anticarbon/devices/{mac}/data."""

    parts = topic.split("/")
    if len(parts) != 4:
        return None
    if parts[0] != "anticarbon" or parts[1] != "devices" or parts[3] != "data":
        return None
    return parts[2]


def on_connect(client: mqtt.Client, userdata, flags, reason_code, properties=None) -> None:
    """MQTT connect callback."""

    _ = userdata, flags, reason_code, properties
    client.subscribe(settings.mqtt_topic)


def on_message(client: mqtt.Client, userdata, msg: mqtt.MQTTMessage) -> None:
    """Handle an incoming ESP32 MQTT payload in a single DB transaction."""

    _ = client, userdata
    topic_mac = _parse_topic(msg.topic)
    if topic_mac is None:
        return

    try:
        raw_payload = json.loads(msg.payload.decode("utf-8"))
        payload = MQTTMeasurementPayload.model_validate(raw_payload)
    except (json.JSONDecodeError, ValueError):
        return

    if payload.mac != topic_mac:
        return

    db = SessionLocal()
    try:
        measured_at = payload.timestamp or utc_now_naive()
        if isinstance(measured_at, datetime) and measured_at.tzinfo is not None:
            measured_at = measured_at.astimezone(UTC).replace(tzinfo=None)
        with db.begin():
            device = db.query(IoTDevice).filter(IoTDevice.mac_address == payload.mac).first()
            if device is None:
                return

            device.last_seen = measured_at
            device.status = DeviceStatus.online

            created_measurements: list[tuple[Measurement, Sensor]] = []
            for field_name, sensor_type in SENSOR_FIELD_MAP.items():
                sensor = (
                    db.query(Sensor)
                    .filter(
                        Sensor.device_id == device.id,
                        Sensor.sensor_type == sensor_type,
                        Sensor.is_active.is_(True),
                    )
                    .first()
                )
                if sensor is None:
                    continue

                measurement = Measurement(
                    sensor_id=sensor.id,
                    value=float(getattr(payload, field_name)),
                    measured_at=measured_at,
                )
                db.add(measurement)
                created_measurements.append((measurement, sensor))

            db.flush()

            for measurement, sensor in created_measurements:
                try:
                    score_new_measurement(db, measurement, sensor.id)
                except Exception:
                    logger.exception("Anomaly scoring failed for sensor %s", sensor.id)
                    measurement.is_anomaly = False
                    measurement.anomaly_score = 0.0

                try:
                    check_and_create_alert(db, measurement, sensor)
                except Exception:
                    logger.exception("Alert evaluation failed for sensor %s", sensor.id)

        manager.schedule_broadcast(
            str(device.id),
            {
                "co2": payload.co2,
                "temperature": payload.temperature,
                "humidity": payload.humidity,
                "mac": payload.mac,
                "timestamp": measured_at.isoformat(),
            },
        )
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def start_mqtt_client() -> mqtt.Client:
    """Create, connect, and run MQTT client loop in a background thread."""

    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
    client.on_connect = on_connect
    client.on_message = on_message
    client.connect(settings.mqtt_broker, settings.mqtt_port, keepalive=60)

    thread = threading.Thread(target=client.loop_forever, daemon=True)
    thread.start()
    return client
