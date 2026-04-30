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
npm run dev
```

## Default Local URLs

- API: `http://localhost:8000`
- API docs: `http://localhost:8000/docs`
- Frontend: `http://localhost:5173`
