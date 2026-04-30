"""Integration tests for live websocket endpoint."""

import asyncio
from datetime import datetime

from app.websocket.manager import manager


def test_websocket_connects(client, test_device):
    """WebSocket endpoint should accept a connection."""

    with client.websocket_connect(f"/ws/live/{test_device.id}") as websocket:
        assert websocket is not None


def test_websocket_receives_broadcast(client, test_device):
    """Connected clients should receive broadcast payloads."""

    with client.websocket_connect(f"/ws/live/{test_device.id}") as websocket:
        payload = {
            "measurement_id": 1,
            "sensor_id": 1,
            "value": 451.2,
            "measured_at": datetime.utcnow().isoformat(),
            "is_anomaly": False,
            "anomaly_score": 0.11,
        }
        asyncio.run(manager.broadcast(str(test_device.id), payload))
        received = websocket.receive_json()
        assert received["value"] == 451.2


def test_websocket_disconnects_cleanly(client, test_device):
    """Closed websocket connections should be removed from the manager."""

    with client.websocket_connect(f"/ws/live/{test_device.id}") as websocket:
        assert str(test_device.id) in manager.active_connections
        websocket.close()
    assert str(test_device.id) not in manager.active_connections
