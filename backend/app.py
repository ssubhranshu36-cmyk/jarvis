import os
import sys
import asyncio
import json
from datetime import datetime
from typing import Dict, Any, Optional

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Query, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from backend.core.config import settings
from backend.core.logger import logger, get_diagnostics_logs
from backend.core.errors import register_error_handlers, JarvisBaseException, SecurityViolationError
from backend.modules.voice_service import voice_service
from backend.modules.system_monitor import system_monitor
from backend.modules.command_executor import command_executor
from backend.modules.execution_engine import execution_engine
from backend.modules.local_storage import local_storage
from backend.adapters.brain_adapter import brain_adapter
from backend.core.startup_checks import run_startup_checks

# Initialize FastAPI App
app = FastAPI(
    title="JARVIS Web-First Architecture Core",
    description="FastAPI Backend for JARVIS Web-First Architecture (Phase 2)",
    version="2.0.0"
)

# Register Centralized Error Handlers
register_error_handlers(app)

# Enable CORS for React/Vite development & local deployment
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Pydantic Request Models ---
class CommandRequest(BaseModel):
    command: str
    args: Optional[str] = None

class ActionExecutionRequest(BaseModel):
    action: Optional[str] = None
    params: Optional[Dict[str, Any]] = None
    directive: Optional[str] = None
    confirmed: bool = False

class ConfirmationActionRequest(BaseModel):
    token: str
    approved: bool

class SpeakRequest(BaseModel):
    text: str
    rate: Optional[int] = None
    volume: Optional[int] = None

class TranscriptAnalyzeRequest(BaseModel):
    transcript: str
    language: str = "en-US"

class StorageSetRequest(BaseModel):
    key: str
    value: str

class BrainDirectiveRequest(BaseModel):
    directive: str
    context: Optional[Dict[str, Any]] = None

# --- REST Endpoints ---

@app.get("/")
def get_root():
    return {
        "system": "JARVIS MK-VII Web-First Core",
        "status": "ONLINE",
        "version": "2.0.0",
        "environment": settings.JARVIS_ENV,
        "endpoints": {
            "health": "/api/health",
            "diagnostics": "/api/diagnostics",
            "system": "/api/system/status",
            "processes": "/api/system/processes",
            "network": "/api/system/network",
            "disks": "/api/system/disks",
            "logs": "/api/system/logs",
            "commands": "/api/commands/execute",
            "execution": "/api/execution/run",
            "execution_confirm": "/api/execution/confirm",
            "execution_audit": "/api/execution/audit",
            "execution_manifest": "/api/execution/manifest",
            "voice": "/api/voice/speak",
            "storage": "/api/storage",
            "brain_boundary": "/api/brain/info",
            "ws_telemetry": "/ws/telemetry",
            "ws_events": "/ws/events"
        }
    }

@app.get("/api/health")
def get_health():
    """
    Initial API health check & module readiness probe.
    """
    telemetry = system_monitor.get_telemetry_snapshot()
    storage_ok = True
    try:
        local_storage.get("__healthcheck__")
    except Exception:
        storage_ok = False

    v_stat = voice_service.get_status()
    speech_ok = v_stat.get("speech_intelligence_status") == "ONLINE"

    return {
        "status": "HEALTHY",
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "modules": {
            "system_monitoring": "ONLINE" if telemetry.get("status") == "ONLINE" else "DEGRADED",
            "voice_services": "ONLINE" if speech_ok else "DEGRADED",
            "command_execution": "ENABLED" if settings.ENABLE_SYSTEM_EXECUTION else "DISABLED",
            "local_storage": "ONLINE" if storage_ok else "OFFLINE",
            "brain_adapter_boundary": "INITIALIZED (BOUNDARY ONLY)"
        },
        "system_telemetry": {
            "cpu_percent": telemetry.get("cpu", {}).get("percent", 0.0),
            "memory_percent": telemetry.get("memory", {}).get("percent", 0.0),
            "battery_percent": telemetry.get("battery", {}).get("percent", 100),
            "os": f"{telemetry.get('os', {}).get('system', 'Windows')} {telemetry.get('os', {}).get('release', '')}".strip()
        }
    }

@app.get("/api/diagnostics")
def get_diagnostics():
    """
    Returns telemetry diagnostics, startup validation checks, and recent structured log records.
    """
    return {
        "telemetry": system_monitor.get_telemetry_snapshot(),
        "startup_validation": run_startup_checks(voice_service),
        "recent_logs": get_diagnostics_logs(),
        "storage_db": settings.STORAGE_DB_PATH,
        "environment": settings.JARVIS_ENV
    }

# --- Module: System Monitoring ---
@app.get("/api/system/status")
def get_system_status():
    return system_monitor.get_telemetry_snapshot()

@app.get("/api/system/processes")
def get_system_processes(limit: int = Query(25, ge=1, le=100)):
    return {
        "count": limit,
        "processes": system_monitor.get_top_processes(limit=limit)
    }

@app.get("/api/system/network")
def get_system_network():
    snapshot = system_monitor.get_telemetry_snapshot()
    return {
        "network": snapshot.get("network", {})
    }

@app.get("/api/system/disks")
def get_system_disks():
    return {
        "partitions": system_monitor.get_disk_partitions_summary()
    }

@app.get("/api/system/logs")
def get_system_logs():
    return {
        "logs": get_diagnostics_logs()
    }

# --- Module: Command Execution ---
@app.post("/api/commands/execute")
def execute_command_endpoint(req: CommandRequest):
    res = command_executor.execute_command(req.command, req.args)
    local_storage.log_command(req.command, res["success"], res.get("message"))
    return res

@app.get("/api/commands/history")
def get_commands_history(limit: int = Query(50, ge=1, le=200)):
    return {
        "count": limit,
        "history": local_storage.get_command_history(limit)
    }

# --- Module: Phase 8 Local Execution Framework ---
@app.post("/api/execution/run")
def run_execution_endpoint(req: ActionExecutionRequest):
    """
    Executes an explicitly allowlisted action or validates a deterministic directive.
    Never executes arbitrary commands or invokes AI model generation.
    """
    if req.directive:
        parsed = execution_engine.parse_natural_directive(req.directive)
        action = parsed["action"]
        params = parsed["params"]
    elif req.action:
        action = req.action
        params = req.params or {}
    else:
        raise SecurityViolationError("Either 'action' or 'directive' must be provided.")

    return execution_engine.execute_action(
        action=action,
        params=params,
        confirmed=req.confirmed,
        client="rest_api"
    )

@app.post("/api/execution/confirm")
def confirm_execution_endpoint(req: ConfirmationActionRequest):
    """
    Confirms or cancels a pending destructive operation (with 60-second TTL).
    """
    return execution_engine.confirm_action(req.token, req.approved)

@app.get("/api/execution/audit")
def get_execution_audit_endpoint(
    limit: int = Query(50, ge=1, le=200),
    action: Optional[str] = None
):
    """
    Returns persistent SQLite audit records for all executions and confirmations.
    """
    return {
        "count": limit,
        "audit": local_storage.get_execution_audit(limit=limit, action=action)
    }

@app.get("/api/execution/manifest")
def get_execution_manifest_endpoint():
    """
    Returns capability manifest and strict allowlist parameters.
    """
    return execution_engine.get_capabilities_manifest()

# --- Module: Voice Services ---
@app.post("/api/voice/speak")
def speak_endpoint(req: SpeakRequest):
    return voice_service.speak(req.text, req.rate, req.volume)

@app.get("/api/voice/status")
def get_voice_status():
    return voice_service.get_status()

@app.get("/api/voice/intelligence")
def get_voice_intelligence():
    if voice_service.intelligence is None:
        return voice_service.get_status()["speech_intelligence"]
    return voice_service.intelligence.get_capabilities()

@app.post("/api/voice/classify")
def classify_voice_transcript(req: TranscriptAnalyzeRequest):
    return voice_service.analyze_transcript(req.transcript, language=req.language)

# --- Module: Local Storage ---
@app.get("/api/storage")
def list_storage():
    return {
        "items": local_storage.list_all()
    }

@app.get("/api/storage/{key}")
def get_storage_key(key: str):
    item = local_storage.get(key)
    if not item:
        raise JarvisBaseException(f"Storage key '{key}' not found.", code="KEY_NOT_FOUND")
    return item

@app.post("/api/storage")
def set_storage_key(req: StorageSetRequest):
    return local_storage.set(req.key, req.value)

@app.delete("/api/storage/{key}")
def delete_storage_key(key: str):
    success = local_storage.delete(key)
    return {"deleted": success, "key": key}

# --- Module: Future Brain Integration Adapter (Boundary Only) ---
@app.get("/api/brain/info")
def get_brain_adapter_info():
    return brain_adapter.get_model_info()

@app.post("/api/brain/directive")
async def process_brain_directive(req: BrainDirectiveRequest):
    """
    Submits a directive to the brain adapter boundary.
    Returns the boundary notice (no AI brain created).
    """
    resp = await brain_adapter.process_directive(req.directive, req.context)
    return resp.to_dict()

# --- WebSockets: Real-Time Communication ---

@app.websocket("/ws/telemetry")
async def websocket_telemetry(websocket: WebSocket):
    """
    Pushes real-time CPU, RAM, Battery, and Disk telemetry snapshots to the frontend (1 Hz).
    """
    await websocket.accept()
    logger.info("WebSocket /ws/telemetry client connected")
    try:
        while True:
            snapshot = system_monitor.get_telemetry_snapshot()
            await websocket.send_json({
                "type": "TELEMETRY_UPDATE",
                "data": snapshot
            })
            await asyncio.sleep(1.0)
    except WebSocketDisconnect:
        logger.info("WebSocket /ws/telemetry client disconnected")
    except Exception as e:
        logger.error(f"WebSocket /ws/telemetry error: {e}")

@app.websocket("/ws/events")
async def websocket_events(websocket: WebSocket):
    """
    Bidirectional WebSocket event bus for UI actions, live voice state, and commands.
    """
    await websocket.accept()
    logger.info("WebSocket /ws/events client connected")
    try:
        while True:
            raw_data = await websocket.receive_text()
            try:
                msg = json.loads(raw_data)
                action = msg.get("action")
                payload = msg.get("payload", {})

                if action == "PING":
                    await websocket.send_json({"type": "PONG", "timestamp": datetime.utcnow().isoformat() + "Z"})
                elif action == "EXECUTE_COMMAND":
                    cmd = payload.get("command", "")
                    args = payload.get("args")
                    res = command_executor.execute_command(cmd, args)
                    local_storage.log_command(cmd, res["success"], res.get("message"))
                    await websocket.send_json({"type": "COMMAND_RESULT", "data": res})
                elif action == "EXECUTE_ACTION":
                    act = payload.get("action")
                    params = payload.get("params", {})
                    directive = payload.get("directive")
                    confirmed = payload.get("confirmed", False)
                    if directive:
                        parsed = execution_engine.parse_natural_directive(directive)
                        act = parsed["action"]
                        params = parsed["params"]
                    exec_res = execution_engine.execute_action(act, params, confirmed=confirmed, client="websocket")
                    await websocket.send_json({"type": "ACTION_RESULT", "data": exec_res})
                elif action == "CONFIRM_ACTION":
                    token = payload.get("token", "")
                    approved = payload.get("approved", False)
                    conf_res = execution_engine.confirm_action(token, approved)
                    await websocket.send_json({"type": "ACTION_RESULT", "data": conf_res})
                elif action == "SPEAK":
                    txt = payload.get("text", "")
                    res = voice_service.speak(txt)
                    await websocket.send_json({"type": "VOICE_STATUS", "data": res})
                elif action == "BRAIN_DIRECTIVE":
                    directive = payload.get("directive", "")
                    b_resp = await brain_adapter.process_directive(directive)
                    await websocket.send_json({"type": "BRAIN_BOUNDARY_RESPONSE", "data": b_resp.to_dict()})
                else:
                    await websocket.send_json({"type": "ACK", "message": f"Action '{action}' received."})
            except Exception as ex:
                await websocket.send_json({"type": "ERROR", "message": str(ex)})
    except WebSocketDisconnect:
        logger.info("WebSocket /ws/events client disconnected")
    except Exception as e:
        logger.error(f"WebSocket /ws/events error: {e}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.app:app", host=settings.HOST, port=settings.PORT, reload=False)
