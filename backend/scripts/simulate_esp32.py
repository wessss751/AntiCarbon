"""Publish simulated ESP32 telemetry to the AntiCarbon MQTT broker."""

from __future__ import annotations

import argparse
from datetime import UTC, datetime
import json
import math
from pathlib import Path
import random
import sys
import time

import paho.mqtt.client as mqtt

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.config import get_settings


def build_parser() -> argparse.ArgumentParser:
    settings = get_settings()
    parser = argparse.ArgumentParser(
        description="Publish simulated CO2, temperature, and humidity packets to the AntiCarbon MQTT broker.",
    )
    parser.add_argument("--mac", required=True, help="MAC address of an existing IoTDevice in the backend database.")
    parser.add_argument("--broker", default=settings.mqtt_broker, help="MQTT broker hostname.")
    parser.add_argument("--port", type=int, default=settings.mqtt_port, help="MQTT broker port.")
    parser.add_argument(
        "--topic",
        default=None,
        help="Override the MQTT topic. Defaults to anticarbon/devices/{mac}/data.",
    )
    parser.add_argument("--count", type=int, default=1, help="Number of packets to publish.")
    parser.add_argument("--interval", type=float, default=30.0, help="Seconds between packets.")
    parser.add_argument("--co2-base", type=float, default=650.0, help="Baseline CO2 value in ppm.")
    parser.add_argument("--co2-jitter", type=float, default=60.0, help="Random CO2 jitter in ppm.")
    parser.add_argument("--temperature-base", type=float, default=24.0, help="Baseline temperature.")
    parser.add_argument("--temperature-jitter", type=float, default=1.5, help="Temperature jitter.")
    parser.add_argument("--humidity-base", type=float, default=55.0, help="Baseline relative humidity.")
    parser.add_argument("--humidity-jitter", type=float, default=4.0, help="Humidity jitter.")
    parser.add_argument(
        "--spike-every",
        type=int,
        default=0,
        help="Inject a CO2 spike every N packets. Use 0 to disable spikes.",
    )
    parser.add_argument(
        "--spike-value",
        type=float,
        default=1600.0,
        help="CO2 value used for injected spikes.",
    )
    parser.add_argument(
        "--seed",
        type=int,
        default=None,
        help="Optional random seed for reproducible telemetry.",
    )
    return parser


def build_payload(args: argparse.Namespace, index: int) -> dict[str, float | str]:
    phase = index / 6.0
    co2 = args.co2_base + math.sin(phase) * (args.co2_jitter / 2) + random.uniform(-args.co2_jitter, args.co2_jitter)
    temperature = args.temperature_base + math.sin(phase / 2) * 0.8 + random.uniform(
        -args.temperature_jitter,
        args.temperature_jitter,
    )
    humidity = args.humidity_base + math.cos(phase / 2) * 2.5 + random.uniform(
        -args.humidity_jitter,
        args.humidity_jitter,
    )

    if args.spike_every > 0 and (index + 1) % args.spike_every == 0:
        co2 = args.spike_value

    payload = {
        "co2": round(max(co2, 300.0), 2),
        "temperature": round(temperature, 2),
        "humidity": round(min(max(humidity, 5.0), 95.0), 2),
        "mac": args.mac,
        "timestamp": datetime.now(UTC).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
    }
    return payload


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()

    if args.seed is not None:
        random.seed(args.seed)

    topic = args.topic or f"anticarbon/devices/{args.mac}/data"
    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
    client.connect(args.broker, args.port, keepalive=60)
    client.loop_start()

    try:
        for index in range(args.count):
            payload = build_payload(args, index)
            encoded = json.dumps(payload)
            result = client.publish(topic, encoded, qos=0, retain=False)
            result.wait_for_publish()
            print(f"[{index + 1}/{args.count}] topic={topic} payload={encoded}")

            if index < args.count - 1:
                time.sleep(max(args.interval, 0.0))
    finally:
        client.loop_stop()
        client.disconnect()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
