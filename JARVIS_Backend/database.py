import sqlite3
import os
import json
import uuid
from datetime import datetime
from typing import List, Dict, Any, Optional

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "jarvis_memory.db")

def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_connection()
    cursor = conn.cursor()
    
    # 1. User & Authentication
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        auth_token TEXT UNIQUE NOT NULL,
        created_at TEXT NOT NULL
    )
    """)
    
    # Default user if none exists
    cursor.execute("SELECT id FROM users WHERE username = 'commander'")
    if not cursor.fetchone():
        cursor.execute("""
        INSERT INTO users (id, username, auth_token, created_at)
        VALUES ('user-001', 'commander', 'JARVIS-MK7-SECURE-KEY-2026', ?)
        """, (datetime.utcnow().isoformat() + "Z",))

    # 2. Registered Devices (Device Identification)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS devices (
        device_id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        device_name TEXT NOT NULL,
        platform TEXT NOT NULL, -- 'android' | 'windows' | 'web'
        ip_address TEXT,
        last_seen TEXT NOT NULL,
        is_active INTEGER DEFAULT 1,
        capabilities TEXT,
        FOREIGN KEY(user_id) REFERENCES users(id)
    )
    """)
    
    # 3. Shared Conversation & Command History (Cross-Device)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS interactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        interaction_uuid TEXT UNIQUE,
        timestamp TEXT NOT NULL,
        device_id TEXT NOT NULL,
        client_type TEXT NOT NULL, -- 'android' | 'desktop'
        conversation_id TEXT DEFAULT 'primary_session',
        prompt TEXT NOT NULL,
        reply TEXT NOT NULL,
        intent TEXT,
        action TEXT,
        success INTEGER DEFAULT 1,
        is_synced INTEGER DEFAULT 1
    )
    """)
    
    # 4. Shared User-Approved Memory
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS memories (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        approval_status TEXT DEFAULT 'approved', -- 'approved' | 'pending' | 'rejected'
        updated_at TEXT NOT NULL,
        source_device_id TEXT,
        source_client TEXT,
        version INTEGER DEFAULT 1
    )
    """)
    
    # 5. Global Settings Store
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
    )
    """)
    
    # Pre-seed default settings
    default_settings = {
        "voice_enabled": "true",
        "sound_effects": "true",
        "tactical_hud_mode": "normal",
        "speech_rate": "175",
        "speech_volume": "100",
        "allow_app_launching": "true",
        "require_memory_approval": "false",
        "sync_interval_seconds": "5"
    }
    for k, v in default_settings.items():
        cursor.execute("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)", (k, v))
        
    conn.commit()
    conn.close()

# --- Device Management ---
def register_device(device_id: str, device_name: str, platform: str, ip_address: Optional[str] = None, capabilities: Optional[str] = None) -> Dict[str, Any]:
    conn = get_connection()
    cursor = conn.cursor()
    now = datetime.utcnow().isoformat() + "Z"
    cursor.execute("""
    INSERT INTO devices (device_id, user_id, device_name, platform, ip_address, last_seen, is_active, capabilities)
    VALUES (?, 'user-001', ?, ?, ?, ?, 1, ?)
    ON CONFLICT(device_id) DO UPDATE SET
        device_name=excluded.device_name,
        platform=excluded.platform,
        ip_address=COALESCE(excluded.ip_address, devices.ip_address),
        last_seen=excluded.last_seen,
        is_active=1,
        capabilities=COALESCE(excluded.capabilities, devices.capabilities)
    """, (device_id, device_name, platform.lower(), ip_address or "127.0.0.1", now, capabilities or "standard"))
    conn.commit()
    conn.close()
    return {"device_id": device_id, "device_name": device_name, "status": "REGISTERED", "last_seen": now}

def get_all_devices() -> List[Dict[str, Any]]:
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
    SELECT device_id, user_id, device_name, platform, ip_address, last_seen, is_active, capabilities
    FROM devices
    ORDER BY last_seen DESC
    """)
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

def update_device_heartbeat(device_id: str, ip_address: Optional[str] = None):
    conn = get_connection()
    cursor = conn.cursor()
    now = datetime.utcnow().isoformat() + "Z"
    cursor.execute("""
    UPDATE devices SET last_seen = ?, ip_address = COALESCE(?, ip_address), is_active = 1
    WHERE device_id = ?
    """, (now, ip_address, device_id))
    conn.commit()
    conn.close()

def delete_device(device_id: str):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM devices WHERE device_id = ?", (device_id,))
    conn.commit()
    conn.close()

# --- Interactions & Shared History ---
def log_interaction(
    client: str,
    prompt: str,
    reply: str,
    intent: str = "general",
    action: Optional[str] = None,
    device_id: Optional[str] = None,
    conversation_id: str = "primary_session",
    interaction_uuid: Optional[str] = None,
    success: bool = True
) -> str:
    conn = get_connection()
    cursor = conn.cursor()
    now = datetime.utcnow().isoformat() + "Z"
    u_id = interaction_uuid or str(uuid.uuid4())
    dev_id = device_id or f"{client}_node"
    
    # Auto-register device if not known
    register_device(dev_id, f"JARVIS {client.capitalize()} Node", client)

    cursor.execute("""
    INSERT INTO interactions (interaction_uuid, timestamp, device_id, client_type, conversation_id, prompt, reply, intent, action, success, is_synced)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    ON CONFLICT(interaction_uuid) DO NOTHING
    """, (u_id, now, dev_id, client, conversation_id, prompt, reply, intent, action, 1 if success else 0))
    conn.commit()
    conn.close()
    return u_id

def get_recent_history(limit: int = 50, conversation_id: Optional[str] = None) -> List[Dict[str, Any]]:
    conn = get_connection()
    cursor = conn.cursor()
    if conversation_id:
        cursor.execute("""
        SELECT id, interaction_uuid, timestamp, device_id, client_type, conversation_id, prompt, reply, intent, action, success
        FROM interactions
        WHERE conversation_id = ?
        ORDER BY id DESC LIMIT ?
        """, (conversation_id, limit))
    else:
        cursor.execute("""
        SELECT id, interaction_uuid, timestamp, device_id, client_type, conversation_id, prompt, reply, intent, action, success
        FROM interactions
        ORDER BY id DESC LIMIT ?
        """, (limit,))
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

# --- Shared User-Approved Memory ---
def get_all_memories(only_approved: bool = True) -> Dict[str, Any]:
    conn = get_connection()
    cursor = conn.cursor()
    if only_approved:
        cursor.execute("""
        SELECT key, value, approval_status, updated_at, source_device_id, source_client, version
        FROM memories WHERE approval_status = 'approved'
        """)
    else:
        cursor.execute("""
        SELECT key, value, approval_status, updated_at, source_device_id, source_client, version
        FROM memories
        """)
    rows = cursor.fetchall()
    conn.close()
    return {
        r["key"]: {
            "value": r["value"],
            "approval_status": r["approval_status"],
            "updated_at": r["updated_at"],
            "source_device_id": r["source_device_id"],
            "source_client": r["source_client"],
            "version": r["version"]
        } for r in rows
    }

def set_memory(
    key: str,
    value: str,
    client: str = "desktop",
    device_id: Optional[str] = None,
    approval_status: str = "approved"
):
    conn = get_connection()
    cursor = conn.cursor()
    now = datetime.utcnow().isoformat() + "Z"
    dev_id = device_id or f"{client}_node"

    cursor.execute("""
    INSERT INTO memories (key, value, approval_status, updated_at, source_device_id, source_client, version)
    VALUES (?, ?, ?, ?, ?, ?, 1)
    ON CONFLICT(key) DO UPDATE SET
        value = excluded.value,
        approval_status = excluded.approval_status,
        updated_at = excluded.updated_at,
        source_device_id = excluded.source_device_id,
        source_client = excluded.source_client,
        version = memories.version + 1
    """, (key, value, approval_status, now, dev_id, client))
    conn.commit()
    conn.close()

def approve_memory(key: str) -> bool:
    conn = get_connection()
    cursor = conn.cursor()
    now = datetime.utcnow().isoformat() + "Z"
    cursor.execute("""
    UPDATE memories SET approval_status = 'approved', updated_at = ? WHERE key = ?
    """, (now, key))
    changed = cursor.rowcount > 0
    conn.commit()
    conn.close()
    return changed

def delete_memory(key: str):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM memories WHERE key = ?", (key,))
    conn.commit()
    conn.close()

def clear_all_memories():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM memories")
    conn.commit()
    conn.close()

# --- Cross-Device Delta Synchronization ---
def process_sync_payload(device_id: str, client_type: str, client_pending_interactions: List[Dict[str, Any]], client_pending_memories: List[Dict[str, Any]], last_sync_timestamp: Optional[str] = None) -> Dict[str, Any]:
    """
    Two-way synchronization:
    1. Merge incoming client offline interactions & memories into backend DB.
    2. Return new server interactions and memories since client's last_sync_timestamp.
    """
    conn = get_connection()
    cursor = conn.cursor()
    now = datetime.utcnow().isoformat() + "Z"
    
    # Update device heartbeat
    update_device_heartbeat(device_id)

    # 1. Ingest offline interactions
    for item in client_pending_interactions:
        u_id = item.get("interaction_uuid") or str(uuid.uuid4())
        cursor.execute("""
        INSERT INTO interactions (interaction_uuid, timestamp, device_id, client_type, conversation_id, prompt, reply, intent, action, success, is_synced)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
        ON CONFLICT(interaction_uuid) DO NOTHING
        """, (
            u_id,
            item.get("timestamp") or now,
            device_id,
            client_type,
            item.get("conversation_id", "primary_session"),
            item.get("prompt", ""),
            item.get("reply", ""),
            item.get("intent", "general"),
            item.get("action", ""),
            1 if item.get("success", True) else 0
        ))

    # 2. Ingest offline memories
    for mem in client_pending_memories:
        k = mem.get("key")
        v = mem.get("value")
        if k and v:
            cursor.execute("""
            INSERT INTO memories (key, value, approval_status, updated_at, source_device_id, source_client, version)
            VALUES (?, ?, ?, ?, ?, ?, 1)
            ON CONFLICT(key) DO UPDATE SET
                value = excluded.value,
                updated_at = excluded.updated_at,
                source_device_id = excluded.source_device_id,
                source_client = excluded.source_client,
                version = memories.version + 1
            WHERE excluded.updated_at >= memories.updated_at
            """, (
                k,
                v,
                mem.get("approval_status", "approved"),
                mem.get("updated_at") or now,
                device_id,
                client_type
            ))

    conn.commit()

    # 3. Fetch server delta since last_sync_timestamp
    since = last_sync_timestamp or "1970-01-01T00:00:00Z"
    
    cursor.execute("""
    SELECT interaction_uuid, timestamp, device_id, client_type, conversation_id, prompt, reply, intent, action, success
    FROM interactions
    WHERE timestamp > ? AND device_id != ?
    ORDER BY id ASC
    """, (since, device_id))
    new_interactions = [dict(r) for r in cursor.fetchall()]

    cursor.execute("""
    SELECT key, value, approval_status, updated_at, source_device_id, source_client, version
    FROM memories
    WHERE updated_at > ? AND (source_device_id != ? OR source_device_id IS NULL)
    """, (since, device_id))
    new_memories = [dict(r) for r in cursor.fetchall()]

    conn.close()

    return {
        "sync_timestamp": now,
        "synced_device_id": device_id,
        "new_interactions": new_interactions,
        "new_memories": new_memories,
        "server_status": "ONLINE"
    }

# --- Settings ---
def get_settings() -> Dict[str, str]:
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT key, value FROM settings")
    rows = cursor.fetchall()
    conn.close()
    return {r["key"]: r["value"] for r in rows}

def update_settings(updates: Dict[str, str]):
    conn = get_connection()
    cursor = conn.cursor()
    for k, v in updates.items():
        cursor.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", (k, str(v)))
    conn.commit()
    conn.close()
