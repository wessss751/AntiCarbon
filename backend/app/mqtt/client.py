"""MQTT client for ESP32 data ingestion."""

from datetime import UTC, datetime
import json
import logging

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

    _ = userdata, flags, properties
    if getattr(reason_code, "is_failure", False):
        logger.error("MQTT connection failed with reason code %s", reason_code)
        return

    logger.info("MQTT connected to %s:%s", settings.mqtt_broker, settings.mqtt_port)
    client.subscribe(settings.mqtt_topic)


def on_disconnect(client: mqtt.Client, userdata, flags, reason_code, properties=None) -> None:
    """MQTT disconnect callback."""

    _ = client, userdata, flags, properties
    if reason_code:
        logger.warning("MQTT disconnected unexpectedly with reason code %s", reason_code)
    else:
        logger.info("MQTT disconnected cleanly")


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
        logger.warning("MQTT payload rejected on topic %s", msg.topic)
        return

    if payload.mac != topic_mac:
        logger.warning("MQTT payload MAC mismatch on topic %s", msg.topic)
        return

    db = SessionLocal()
    try:
        measured_at = payload.timestamp or utc_now_naive()
        if isinstance(measured_at, datetime) and measured_at.tzinfo is not None:
            measured_at = measured_at.astimezone(UTC).replace(tzinfo=None)
        with db.begin():
            device = db.query(IoTDevice).filter(IoTDevice.mac_address == payload.mac).first()
            if device is None:
                logger.warning("MQTT payload ignored for unknown device %s", payload.mac)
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
    """Create, connect, and run MQTT client loop without blocking API startup."""

    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
    client.on_connect = on_connect
    client.on_disconnect = on_disconnect
    client.on_message = on_message
    if settings.mqtt_username:
        client.username_pw_set(settings.mqtt_username, settings.mqtt_password)
    client.reconnect_delay_set(min_delay=1, max_delay=30)
    client.connect_async(settings.mqtt_broker, settings.mqtt_port, keepalive=60)
    client.loop_start()
    return client
