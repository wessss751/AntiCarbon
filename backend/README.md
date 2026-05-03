# Backend

The backend is a FastAPI application that handles authentication, site and device management, live measurement ingestion, alerting, reporting, and prediction workflows.

## Main Components

- `app/main.py`: FastAPI entrypoint
- `app/routers/`: REST endpoints
- `app/models/`: SQLAlchemy models
- `app/schemas/`: request and response schemas
- `app/services/`: business logic
- `app/ml/`: anomaly detection and prediction utilities
- `app/mqtt/`: MQTT ingestion client
- `app/websocket/`: live feed connection management
- `tests/`: unit and integration coverage

## Local Run

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## Docker

```powershell
docker compose up -d
```

The compose stack starts:

- API server
- PostgreSQL
- Mosquitto MQTT broker
