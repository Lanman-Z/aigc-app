# AIGC App API

Minimal FastAPI placeholder for Python 3.12.

```bash
conda create -n aigc-app python=3.12
conda activate aigc-app
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

Endpoints:

- `GET /health`
- `POST /api/reply`

The frontend currently uses local simulated replies. This backend is only kept
as a small starting point for later integration.
