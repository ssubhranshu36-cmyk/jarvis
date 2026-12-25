"""
JARVIS-BRAIN: FastAPI Application Server
Provides REST endpoints, WebSocket streaming, and CORS for the dashboard.
"""

import sys
from pathlib import Path
brain_root = str(Path(__file__).resolve().parent.parent)
if brain_root not in sys.path:
    sys.path.insert(0, brain_root)

import asyncio
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from .api.router import api_router
from .websocket.connection_manager import ws_manager
from training.training_controller import training_controller
from .database.db import db_manager

app = FastAPI(
    title="JARVIS-BRAIN Development Server",
    description="Local AI Model Development and Training Environment API",
    version="1.0.0"
)

# CORS configuration for Vite frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount REST API
app.include_router(api_router)

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "JARVIS-BRAIN",
        "version": "1.0.0"
    }

@app.websocket("/ws/training")
async def websocket_training_endpoint(websocket: WebSocket):
    await ws_manager.connect(websocket)
    try:
        # Send initial status
        await websocket.send_json(training_controller.get_status())
        while True:
            # Send live telemetry every 1 second
            await asyncio.sleep(1.0)
            await websocket.send_json(training_controller.get_status())
    except (WebSocketDisconnect, Exception):
        ws_manager.disconnect(websocket)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
