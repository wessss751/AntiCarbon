# AntiCarbon

AntiCarbon is a full-stack platform for monitoring carbon-related environmental data across sites and devices. The current implementation combines a FastAPI backend, a React frontend, MQTT-based device ingestion, alerting, reporting, and prediction workflows.

## Repository Layout

```text
.
|-- backend/    FastAPI API, database models, MQTT integration, tests
|-- frontend/   React + Vite dashboard
|-- docs/       Project notes, setup, architecture
|-- firmware/   Embedded and device-side code
|-- hardware/   Schematics, wiring, CAD, and component notes
|-- tests/      Cross-stack and validation notes
```

## Current Stack

- Backend: FastAPI, SQLAlchemy, Alembic, PostgreSQL, MQTT
- Frontend: React, TypeScript, Vite, Tailwind CSS, React Query
- Messaging: Eclipse Mosquitto
- Features: authentication, site and asset management, live feed, alerts, AI predictions, reports

## Main Application Areas

- Authentication and user management
- Site, device, and sensor management
- Measurement ingestion and live websocket updates
- Alert thresholds and notifications
- AI prediction and anomaly workflows
- Report generation and dashboard views

## Local Development

Backend services currently live in [`backend/`](./backend), and the frontend app lives in [`frontend/`](./frontend).

- Backend entrypoint: `backend/app/main.py`
- Backend compose file: `backend/docker-compose.yml`
- Frontend package manifest: `frontend/package.json`

Setup instructions and architecture notes are available in [`docs/`](./docs).
