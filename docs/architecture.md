# Architecture

## Backend

The backend is a FastAPI application with:

- REST routes for auth, users, sites, devices, sensors, measurements, alerts, predictions, and reports
- SQLAlchemy models and Alembic migrations
- MQTT ingestion for device-side updates
- websocket support for live device streams
- scheduled ML and prediction tasks

Core backend entrypoint:

- `backend/app/main.py`

## Frontend

The frontend is a React dashboard built with Vite and TypeScript.

Main views currently include:

- dashboard
- login
- live feed
- alerts
- AI predictions
- reports
- site management
- asset management
- threshold configuration
- user management
- profile

## Infrastructure

- PostgreSQL for persisted relational data
- Mosquitto for MQTT broker services
- Docker Compose for local backend service orchestration
