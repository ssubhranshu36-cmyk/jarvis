import urllib.request
import urllib.parse
import urllib.error
import json
import time
import asyncio
import websockets

BASE_URL = "http://127.0.0.1:8000"

def make_req(path, method="GET", data=None):
    url = f"{BASE_URL}{path}"
    headers = {"Content-Type": "application/json"}
    payload = json.dumps(data).encode("utf-8") if data is not None else None
    req = urllib.request.Request(url, data=payload, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=5) as resp:
        return json.loads(resp.read().decode("utf-8"))

def test_phase10_master_integration():
    print("==========================================================")
    print("   JARVIS MK-VII PHASE 10 MASTER SYSTEM INTEGRATION       ")
    print("==========================================================")

    # 1. Backend Core & Health Probe
    print("\n[1] Probing Backend Core & Health Handshake...")
    health = make_req("/api/health")
    assert health["status"] == "HEALTHY"
    assert health["modules"]["system_monitoring"] == "ONLINE"
    assert health["modules"]["voice_services"] == "ONLINE"
    assert health["modules"]["local_storage"] == "ONLINE"
    assert health["modules"]["brain_adapter_boundary"] == "INITIALIZED (BOUNDARY ONLY)"
    print("  -> Backend Health Check: HEALTHY across all 5 operational subsystems")

    # 2. Genuine System Telemetry
    print("\n[2] Probing Genuine Local System Hardware Telemetry...")
    telemetry = make_req("/api/system/status")
    cpu = telemetry["cpu"]
    mem = telemetry["memory"]
    disk = telemetry["disk"]
    net = telemetry["network"]
    procs = telemetry["processes"]

    assert cpu["cores_logical"] >= 1
    assert len(cpu["per_core"]) == cpu["cores_logical"]
    assert mem["total_gb"] > 0
    assert len(disk["partitions"]) >= 1
    assert procs["total_count"] > 0
    print(f"  -> Hardware verified: {cpu['cores_logical']} cores ({cpu['frequency_mhz']} MHz), {mem['total_gb']} GB RAM, {len(disk['partitions'])} drive partitions, {procs['total_count']} active processes")

    # 3. Voice Services
    print("\n[3] Probing Voice Synthesis Engine...")
    voice_status = make_req("/api/voice/status")
    assert voice_status["engine"] is not None
    speak_res = make_req("/api/voice/speak", method="POST", data={"text": "JARVIS MK-VII master system integration verified."})
    assert speak_res["status"] == "QUEUED"
    print(f"  -> Voice Engine: {voice_status['engine']} (State: {voice_status['state']}, Queued: True)")

    # 4. Zero-Trust Execution Framework & Security Constraints
    print("\n[4] Probing Command Execution & Zero-Trust Security Allowlist...")
    # Allowlisted action: hostname
    exec_res = make_req("/api/execution/run", method="POST", data={"action": "SYSTEM_CMD", "params": {"command": "hostname"}})
    assert exec_res["success"] is True
    assert exec_res["exit_code"] == 0

    # Unallowlisted security rejection
    try:
        make_req("/api/execution/run", method="POST", data={"action": "SYSTEM_CMD", "params": {"command": "format"}})
        assert False, "Format must be rejected"
    except urllib.error.HTTPError as e:
        err = json.loads(e.read().decode())
        assert err["error"]["code"] == "SECURITY_VIOLATION"
    print("  -> Execution Engine: Strict allowlist validated; arbitrary command rejected")

    # 5. Local Storage (SQLite Persistent Vault)
    print("\n[5] Probing SQLite Persistent Storage CRUD & History...")
    key = "phase10_validation_key"
    val = f"Verified_{int(time.time())}"
    set_res = make_req("/api/storage", method="POST", data={"key": key, "value": val})
    assert set_res["key"] == key

    get_res = make_req(f"/api/storage/{key}")
    assert get_res["value"] == val

    del_res = make_req(f"/api/storage/{key}", method="DELETE")
    assert del_res["deleted"] is True
    print("  -> Local Storage: SQLite CRUD verified successfully")

    # 6. Centralized Error Handling Envelope
    print("\n[6] Probing Centralized Error Handling Envelopes...")
    try:
        make_req("/api/storage/non_existent_key_phase10")
        assert False, "Should fail with 400"
    except urllib.error.HTTPError as e:
        err = json.loads(e.read().decode())
        assert err["error"]["code"] == "KEY_NOT_FOUND"
        assert "timestamp" in err["error"]
        assert "path" in err["error"]
    print("  -> Error Envelope: Standardized error format confirmed")

    # 7. WebSockets: Telemetry (1 Hz) & Event Bus
    print("\n[7] Probing Real-Time WebSockets (/ws/telemetry & /ws/events)...")
    async def test_websockets():
        # Telemetry stream
        async with websockets.connect("ws://127.0.0.1:8000/ws/telemetry") as ws_telem:
            raw_t = await asyncio.wait_for(ws_telem.recv(), timeout=4)
            t_msg = json.loads(raw_t)
            assert t_msg["type"] == "TELEMETRY_UPDATE"
            assert "cpu" in t_msg["data"]
            print(f"  -> WebSocket /ws/telemetry: Received frame ({t_msg['data']['cpu']['percent']}% CPU)")

        # Events bus
        async with websockets.connect("ws://127.0.0.1:8000/ws/events") as ws_events:
            await ws_events.send(json.dumps({"action": "PING"}))
            raw_p = await asyncio.wait_for(ws_events.recv(), timeout=3)
            p_msg = json.loads(raw_p)
            assert p_msg["type"] == "PONG"
            print("  -> WebSocket /ws/events: Bidirectional PONG handshake verified")

    asyncio.run(test_websockets())

    # 8. Future Brain Boundary Isolation Check
    print("\n[8] Verifying AI Brain Boundary Isolation...")
    brain_info = make_req("/api/brain/info")
    assert brain_info["connected"] is False
    assert brain_info["status"] == "UNINITIALIZED"
    print("  -> Brain Boundary: Confirmed unattached scaffold (no AI brain loaded)")

    print("\n==========================================================")
    print("   PHASE 10 MASTER BACKEND INTEGRATION PASSED (100%)      ")
    print("==========================================================")

if __name__ == "__main__":
    test_phase10_master_integration()
