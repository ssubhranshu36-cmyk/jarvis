import os
import sys
import json
import asyncio
from datetime import datetime
from typing import Dict, Any, Optional, List

from fastapi import FastAPI, HTTPException, Query, Depends, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from database import (
    init_db, log_interaction, get_recent_history,
    get_all_memories, set_memory, approve_memory, delete_memory, clear_all_memories,
    get_settings, update_settings, register_device, get_all_devices,
    update_device_heartbeat, delete_device, process_sync_payload
)
from auth import verify_token, DEFAULT_SYSTEM_TOKEN
from system_service import get_system_telemetry, launch_application, speak_text_async
from ai_engine import process_user_intent

# Initialize database schemas
init_db()

app = FastAPI(
    title="JARVIS MK-VII Core API",
    description="Unified Cross-Device Backend for JARVIS Android and Windows clients",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Request Models
class ChatRequest(BaseModel):
    message: str
    client: str = "desktop" # 'desktop' | 'android'
    device_id: Optional[str] = "local_node"
    conversation_id: Optional[str] = "primary_session"
    speak: Optional[bool] = False

class CommandRequest(BaseModel):
    command: str
    device_id: Optional[str] = "local_node"
    parameters: Optional[Dict[str, Any]] = None

class MemoryItem(BaseModel):
    key: str
    value: str
    client: Optional[str] = "desktop"
    device_id: Optional[str] = "local_node"
    approval_status: Optional[str] = "approved"

class DeviceRegisterRequest(BaseModel):
    device_id: str
    device_name: str
    platform: str # 'android' | 'windows' | 'web'
    capabilities: Optional[str] = "standard"

class HeartbeatRequest(BaseModel):
    device_id: str

class SyncRequest(BaseModel):
    device_id: str
    client_type: str
    last_sync_timestamp: Optional[str] = None
    pending_interactions: List[Dict[str, Any]] = []
    pending_memories: List[Dict[str, Any]] = []

class SpeakRequest(BaseModel):
    text: str


@app.get("/")
def get_root():
    return {
        "system": "JARVIS MK-VII Core Cross-Device Hub",
        "status": "ONLINE",
        "version": "2.0.0",
        "auth": "ENABLED",
        "clients": ["JARVIS_Android", "JARVIS_Desktop", "JARVIS_Web"],
        "endpoints": [
            "/api/status",
            "/api/chat",
            "/api/chat/stream",
            "/api/command",
            "/api/history",
            "/api/memory",
            "/api/devices",
            "/api/sync",
            "/api/settings"
        ]
    }


@app.get("/api/status")
def get_status(device_id: Optional[str] = None):
    """
    Returns real-time host telemetry.
    """
    if device_id:
        update_device_heartbeat(device_id)
    return get_system_telemetry()


@app.post("/api/chat")
def post_chat(req: ChatRequest, token: str = Depends(verify_token)):
    """
    Unified chat endpoint. Shared across Android and Windows.
    """
    reply, intent, meta = process_user_intent(req.message, client=req.client)
    
    settings = get_settings()
    should_speak = req.speak or (settings.get("voice_enabled") == "true" and req.client == "desktop")
    if should_speak:
        speak_text_async(reply)

    interaction_id = log_interaction(
        client=req.client,
        device_id=req.device_id,
        conversation_id=req.conversation_id or "primary_session",
        prompt=req.message,
        reply=reply,
        intent=intent,
        action=str(meta.get("app") or meta.get("mode") or intent)
    )

    return {
        "interaction_id": interaction_id,
        "reply": reply,
        "intent": intent,
        "metadata": meta,
        "conversation_id": req.conversation_id or "primary_session",
        "device_id": req.device_id,
        "client": req.client,
        "timestamp": datetime.utcnow().isoformat() + "Z"
    }


@app.get("/api/chat/stream")
async def chat_stream(
    message: str = Query(...),
    client: str = Query("desktop"),
    device_id: str = Query("local_node"),
    conversation_id: str = Query("primary_session"),
    token: str = Depends(verify_token)
):
    """
    Real-time Server-Sent Events (SSE) streaming endpoint.
    Streams token-by-token response to Android, Windows, or Web clients.
    """
    reply, intent, meta = process_user_intent(message, client=client)

    log_interaction(
        client=client,
        device_id=device_id,
        conversation_id=conversation_id,
        prompt=message,
        reply=reply,
        intent=intent,
        action=str(meta.get("app") or meta.get("mode") or intent)
    )

    async def event_generator():
        # Stream word-by-word with realistic tactical typing cadence
        words = reply.split(" ")
        for i, word in enumerate(words):
            chunk = word + (" " if i < len(words) - 1 else "")
            payload = {
                "chunk": chunk,
                "done": False,
                "index": i
            }
            yield f"data: {json.dumps(payload)}\n\n"
            await asyncio.sleep(0.04)
        
        # Final terminal chunk with complete metadata
        done_payload = {
            "chunk": "",
            "done": True,
            "full_reply": reply,
            "intent": intent,
            "metadata": meta,
            "device_id": device_id,
            "conversation_id": conversation_id,
            "timestamp": datetime.utcnow().isoformat() + "Z"
        }
        yield f"data: {json.dumps(done_payload)}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@app.post("/api/command")
def post_command(req: CommandRequest, token: str = Depends(verify_token)):
    """
    Executes Windows application launching or system action.
    """
    res = launch_application(req.command)
    
    log_interaction(
        client="desktop",
        device_id=req.device_id,
        prompt=f"EXECUTE: {req.command}",
        reply=res["message"],
        intent="system_command",
        action=req.command,
        success=res["success"]
    )
    
    return {
        "success": res["success"],
        "command": res["command"],
        "output": res["message"],
        "device_id": req.device_id,
        "timestamp": datetime.utcnow().isoformat() + "Z"
    }


@app.get("/api/history")
def get_history(
    limit: int = Query(50, ge=1, le=200),
    conversation_id: Optional[str] = None,
    token: str = Depends(verify_token)
):
    """
    Returns shared conversation and command history across all connected devices.
    """
    history = get_recent_history(limit, conversation_id=conversation_id)
    return {
        "count": len(history),
        "conversation_id": conversation_id or "all",
        "history": history
    }


# --- Device Management Interface Endpoints ---
@app.get("/api/devices")
def list_devices(token: str = Depends(verify_token)):
    """
    Returns all registered devices and their live status.
    """
    return {
        "devices": get_all_devices()
    }


@app.post("/api/devices/register")
def register_new_device(req: DeviceRegisterRequest, request: Request, token: str = Depends(verify_token)):
    """
    Registers or updates a device node.
    """
    client_ip = request.client.host if request.client else "127.0.0.1"
    res = register_device(
        device_id=req.device_id,
        device_name=req.device_name,
        platform=req.platform,
        ip_address=client_ip,
        capabilities=req.capabilities
    )
    return res


@app.post("/api/devices/ping")
def ping_device(req: HeartbeatRequest, request: Request, token: str = Depends(verify_token)):
    """
    Heartbeat keepalive from Android or Windows nodes.
    """
    client_ip = request.client.host if request.client else "127.0.0.1"
    update_device_heartbeat(req.device_id, client_ip)
    return {
        "status": "PONG",
        "device_id": req.device_id,
        "server_time": datetime.utcnow().isoformat() + "Z"
    }


@app.delete("/api/devices/{device_id}")
def revoke_device(device_id: str, token: str = Depends(verify_token)):
    """
    Revokes access for a specific device.
    """
    delete_device(device_id)
    return {
        "status": "REVOKED",
        "device_id": device_id
    }


# --- Shared User-Approved Memory Endpoints ---
@app.get("/api/memory")
def get_memory(include_pending: bool = Query(False), token: str = Depends(verify_token)):
    """
    Retrieves cross-client persistent memory items.
    """
    return {
        "memories": get_all_memories(only_approved=not include_pending)
    }


@app.post("/api/memory")
def post_memory(item: MemoryItem, token: str = Depends(verify_token)):
    """
    Saves a shared memory item. If approval is required by settings, marks as pending.
    """
    settings = get_settings()
    req_approval = settings.get("require_memory_approval") == "true"
    initial_status = "pending" if (req_approval and item.approval_status != "approved") else "approved"

    set_memory(
        key=item.key,
        value=item.value,
        client=item.client or "desktop",
        device_id=item.device_id,
        approval_status=initial_status
    )
    return {
        "status": "success",
        "key": item.key,
        "value": item.value,
        "approval_status": initial_status,
        "device_id": item.device_id
    }


@app.put("/api/memory/{key}/approve")
def approve_memory_item(key: str, token: str = Depends(verify_token)):
    """
    User approves a pending memory item.
    """
    success = approve_memory(key)
    if not success:
        raise HTTPException(status_code=404, detail="Memory key not found.")
    return {
        "status": "approved",
        "key": key
    }


@app.delete("/api/memory")
def delete_memory_endpoint(key: Optional[str] = None, token: str = Depends(verify_token)):
    if key:
        delete_memory(key)
        return {"status": "deleted", "key": key}
    else:
        clear_all_memories()
        return {"status": "all_memories_cleared"}


# --- Cross-Device Two-Way Sync Endpoint ---
@app.post("/api/sync")
def sync_device_data(req: SyncRequest, token: str = Depends(verify_token)):
    """
    Synchronizes offline directives & memories between client and server.
    """
    result = process_sync_payload(
        device_id=req.device_id,
        client_type=req.client_type,
        client_pending_interactions=req.pending_interactions,
        client_pending_memories=req.pending_memories,
        last_sync_timestamp=req.last_sync_timestamp
    )
    return result


@app.get("/api/settings")
def get_settings_endpoint(token: str = Depends(verify_token)):
    return {"settings": get_settings()}


@app.post("/api/settings")
def update_settings_endpoint(updates: Dict[str, Any], token: str = Depends(verify_token)):
    update_settings(updates)
    return {"status": "updated", "settings": get_settings()}


@app.post("/api/speak")
def post_speak(req: SpeakRequest, token: str = Depends(verify_token)):
    speak_text_async(req.text)
    return {"status": "speaking", "text": req.text}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app:app", host="0.0.0.0", port=8000, reload=False)
