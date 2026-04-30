# Setup

## Prerequisites

- Python 3.12
- Node.js 20+
- Docker Desktop

## Backend

From `backend/`:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
docker compose up -d
uvicorn app.main:app --reload --port 8000
```

## Frontend

From `frontend/`:

```powershell
npm install
copy .env.example .env
npm run dev
```

## Default Local URLs

- API: `http://localhost:8000`
- API docs: `http://localhost:8000/docs`
- Frontend: `http://localhost:5173`

## Frontend Environment

- `VITE_API_URL`: REST API base URL. Defaults to the current origin in development.
- `VITE_WS_URL`: Optional WebSocket base URL. If omitted, the frontend derives it from `VITE_API_URL` or the active browser origin.
