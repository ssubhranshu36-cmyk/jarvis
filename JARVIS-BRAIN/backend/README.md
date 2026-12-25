# Backend Service

The local FastAPI service driving the JARVIS-BRAIN dashboard.

## Key Features
- **Port**: `8000` (runs locally, no external telemetry).
- **REST Endpoints**: Endpoints under `/api` for dataset inspection, tokenizer configuration, model architecture, training controls, evaluation runs, checkpoints, and experiments.
- **WebSocket Streaming**: `/ws/training` streams real-time step loss, epoch progress, and hardware telemetry directly to the frontend.
- **SQLite Database**: Local database `brain.db` storing experiment metadata and run records.
