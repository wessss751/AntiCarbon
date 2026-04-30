"""WebSocket connection manager."""

import asyncio
from asyncio import AbstractEventLoop

from fastapi import WebSocket


class ConnectionManager:
    """Manage WebSocket subscriptions per device."""

    def __init__(self) -> None:
        self.active_connections: dict[str, list[WebSocket]] = {}
        self._loop: AbstractEventLoop | None = None

    def bind_loop(self, loop: AbstractEventLoop) -> None:
        """Bind the main application loop for cross-thread broadcasts."""

        self._loop = loop

    async def connect(self, websocket: WebSocket, device_id: str) -> None:
        """Accept and register a websocket connection."""

        await websocket.accept()
        self.active_connections.setdefault(device_id, []).append(websocket)

    async def disconnect(self, websocket: WebSocket, device_id: str) -> None:
        """Remove a websocket connection."""

        connections = self.active_connections.get(device_id, [])
        if websocket in connections:
            connections.remove(websocket)
        if not connections:
            self.active_connections.pop(device_id, None)

    async def broadcast(self, device_id: str, data: dict) -> None:
        """Broadcast payload to all clients subscribed to one device."""

        stale: list[WebSocket] = []
        for connection in list(self.active_connections.get(device_id, [])):
            try:
                await connection.send_json(data)
            except Exception:
                stale.append(connection)

        for connection in stale:
            await self.disconnect(connection, device_id)

    def schedule_broadcast(self, device_id: str, data: dict) -> None:
        """Schedule a broadcast from sync code such as MQTT callbacks."""

        if self._loop and self._loop.is_running():
            asyncio.run_coroutine_threadsafe(self.broadcast(device_id, data), self._loop)
            return
        asyncio.run(self.broadcast(device_id, data))


manager = ConnectionManager()
