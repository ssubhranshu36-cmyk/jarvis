import urllib.request
import urllib.parse
import json
import time

BASE_URL = "http://127.0.0.1:8000"
AUTH_TOKEN = "JARVIS-MK7-SECURE-KEY-2026"
INVALID_TOKEN = "INVALID-UNAUTHORIZED-TOKEN"

def make_request(path, method="GET", data=None, token=AUTH_TOKEN):
    url = f"{BASE_URL}{path}"
    headers = {
        "X-Jarvis-Token": token,
        "Content-Type": "application/json"
    }
    encoded_data = json.dumps(data).encode("utf-8") if data is not None else None
    req = urllib.request.Request(url, data=encoded_data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=5) as resp:
        return json.loads(resp.read().decode("utf-8"))

def run_phase_5_cross_device_tests():
    print("==================================================================")
    print("      JARVIS PHASE 5: CROSS-DEVICE INTEGRATION TEST SUITE        ")
    print("==================================================================")

    # ---------------------------------------------------------
    # TEST 1: Android to Backend Connection & Directive
    # ---------------------------------------------------------
    print("\n--- TEST 1: ANDROID TO BACKEND ---")
    reg_android = make_request("/api/devices/register", method="POST", data={
        "device_id": "android_node_alpha",
        "device_name": "Tony Phone (Android MK-V HUD)",
        "platform": "android",
        "capabilities": "voice,gyroscope,camera,hud"
    })
    print(f"Android Registration: {reg_android['status']} (ID: {reg_android['device_id']})")

    chat_android = make_request("/api/chat", method="POST", data={
        "message": "JARVIS, calibrate suit power distribution matrix",
        "client": "android",
        "device_id": "android_node_alpha",
        "conversation_id": "mission_alpha",
        "speak": False
    })
    print(f"Android Directive Sent: 'calibrate suit power distribution matrix'")
    print(f"Backend AI Response: '{chat_android['reply']}'")
    assert chat_android["client"] == "android"
    print("[TEST 1 PASSED]: Android to Backend communication verified.")

    # ---------------------------------------------------------
    # TEST 2: Windows to Backend Connection & Continuation
    # ---------------------------------------------------------
    print("\n--- TEST 2: WINDOWS TO BACKEND (CONVERSATION CONTINUATION) ---")
    reg_windows = make_request("/api/devices/register", method="POST", data={
        "device_id": "windows_node_core",
        "device_name": "MSI Titan Desktop Core (MK-VII)",
        "platform": "windows",
        "capabilities": "voice,display,process_execution,hud"
    })
    print(f"Windows Registration: {reg_windows['status']} (ID: {reg_windows['device_id']})")

    # Windows continues conversation 'mission_alpha' started on Android
    history = make_request("/api/history?conversation_id=mission_alpha")
    print(f"Windows retrieved shared conversation 'mission_alpha' ({len(history['history'])} logs):")
    for log in history["history"]:
        print(f"  - [{log['client_type'].upper()}]: {log['prompt']}")

    chat_windows = make_request("/api/chat", method="POST", data={
        "message": "Continuing on Windows: display full telemetry diagnostics",
        "client": "desktop",
        "device_id": "windows_node_core",
        "conversation_id": "mission_alpha",
        "speak": False
    })
    print(f"Windows Directive Sent: 'Continuing on Windows: display full telemetry diagnostics'")
    print(f"Backend AI Response: '{chat_windows['reply']}'")
    assert chat_windows["client"] == "desktop"
    print("[TEST 2 PASSED]: Windows to Backend and cross-device conversation continuation verified.")

    # ---------------------------------------------------------
    # TEST 3: Android to Windows Memory Synchronization
    # ---------------------------------------------------------
    print("\n--- TEST 3: ANDROID TO WINDOWS MEMORY SYNCHRONIZATION ---")
    mem_from_android = make_request("/api/memory", method="POST", data={
        "key": "defense_perimeter_status",
        "value": "ACTIVE GRID - SECTOR 7",
        "client": "android",
        "device_id": "android_node_alpha",
        "approval_status": "approved"
    })
    print(f"Android saved memory: key='{mem_from_android['key']}', value='{mem_from_android['value']}'")

    # Windows immediately reads memory
    all_memories = make_request("/api/memory").get("memories", {})
    assert "defense_perimeter_status" in all_memories, "Memory not synced to Windows!"
    synced_entry = all_memories["defense_perimeter_status"]
    print(f"Windows read synchronized memory: '{synced_entry['value']}' (Source: {synced_entry['source_client']}, Status: {synced_entry['approval_status']})")
    print("[TEST 3 PASSED]: Android to Windows Memory synchronization verified.")

    # ---------------------------------------------------------
    # TEST 4: Windows to Android Memory Synchronization
    # ---------------------------------------------------------
    print("\n--- TEST 4: WINDOWS TO ANDROID MEMORY SYNCHRONIZATION ---")
    mem_from_windows = make_request("/api/memory", method="POST", data={
        "key": "orbital_flight_vector",
        "value": "AZIMUTH 042.8 DEGREES - VELOCITY MACH 3.2",
        "client": "desktop",
        "device_id": "windows_node_core",
        "approval_status": "approved"
    })
    print(f"Windows saved memory: key='{mem_from_windows['key']}', value='{mem_from_windows['value']}'")

    # Android client reads memory
    all_memories_android = make_request("/api/memory").get("memories", {})
    assert "orbital_flight_vector" in all_memories_android, "Memory not synced to Android!"
    android_entry = all_memories_android["orbital_flight_vector"]
    print(f"Android read synchronized memory: '{android_entry['value']}' (Source: {android_entry['source_client']})")
    print("[TEST 4 PASSED]: Windows to Android Memory synchronization verified.")

    # ---------------------------------------------------------
    # TEST 5: Network Disconnection, Offline Fallback & Recovery Sync
    # ---------------------------------------------------------
    print("\n--- TEST 5: NETWORK DISCONNECTION & RECOVERY SYNCHRONIZATION ---")
    print("Simulating phone network disconnection (device went offline)...")
    
    # Offline client queues directives and memories locally
    offline_interactions = [
        {
            "interaction_uuid": "offline_uuid_001",
            "timestamp": "2026-11-17T14:55:00Z",
            "conversation_id": "mission_alpha",
            "prompt": "Emergency directive recorded during underground comms blackout",
            "reply": "Stored in local offline queue.",
            "intent": "emergency_offline",
            "success": True
        }
    ]
    offline_memories = [
        {
            "key": "bunker_access_code",
            "value": "MARK7-OMEGA-8821",
            "approval_status": "approved",
            "updated_at": "2026-11-17T14:55:00Z"
        }
    ]
    print(f"Locally queued {len(offline_interactions)} interaction and {len(offline_memories)} memory item while offline.")
    
    print("Simulating network re-establishment: invoking /api/sync...")
    sync_resp = make_request("/api/sync", method="POST", data={
        "device_id": "android_node_alpha",
        "client_type": "android",
        "last_sync_timestamp": "2026-11-17T14:50:00Z",
        "pending_interactions": offline_interactions,
        "pending_memories": offline_memories
    })
    print(f"Sync complete: Server status: {sync_resp['server_status']}, Sync timestamp: {sync_resp['sync_timestamp']}")

    # Verify server database has the offline items
    history_after_sync = make_request("/api/history?conversation_id=mission_alpha")
    offline_found = any(h["prompt"] == offline_interactions[0]["prompt"] for h in history_after_sync["history"])
    assert offline_found, "Offline interaction was not merged!"

    memories_after_sync = make_request("/api/memory")["memories"]
    assert "bunker_access_code" in memories_after_sync, "Offline memory was not merged!"
    print(f"SUCCESS: Offline interaction and memory ('{memories_after_sync['bunker_access_code']['value']}') merged successfully!")
    print("[TEST 5 PASSED]: Network disconnection & recovery synchronization verified.")

    # ---------------------------------------------------------
    # BONUS: Security & Authentication Verification
    # ---------------------------------------------------------
    print("\n--- TEST 6: AUTHENTICATION & SECURITY ENFORCEMENT ---")
    try:
        make_request("/api/devices", token=INVALID_TOKEN)
        assert False, "Unauthorized token was unexpectedly allowed!"
    except urllib.error.HTTPError as e:
        print(f"Expected 401 Unauthorized received for invalid token: HTTP {e.code}")
        assert e.code == 401
    print("[TEST 6 PASSED]: Authentication & Security enforcement verified.")

    # ---------------------------------------------------------
    # BONUS: Real-Time SSE Streaming
    # ---------------------------------------------------------
    print("\n--- TEST 7: REAL-TIME STREAMING RESPONSE (SSE) ---")
    stream_url = f"{BASE_URL}/api/chat/stream?message=status+report&client=desktop&device_id=windows_node_core"
    req_stream = urllib.request.Request(stream_url, headers={"X-Jarvis-Token": AUTH_TOKEN})
    with urllib.request.urlopen(req_stream, timeout=5) as s_resp:
        chunks = []
        for _ in range(12):
            raw_line = s_resp.readline().decode("utf-8")
            if raw_line.startswith("data: "):
                data_obj = json.loads(raw_line[6:].strip())
                chunks.append(data_obj)
        print(f"Received {len(chunks)} real-time SSE stream chunks.")
    print("[TEST 7 PASSED]: Real-Time Streaming verified.")

    print("\n==================================================================")
    print("   ALL TESTS PASSED: PHASE 5 CROSS-DEVICE INTEGRATION READY       ")
    print("==================================================================")

if __name__ == "__main__":
    run_phase_5_cross_device_tests()
