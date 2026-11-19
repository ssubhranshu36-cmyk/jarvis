import urllib.request
import urllib.parse
import json
import time

BASE_URL = "http://127.0.0.1:8000"

def make_req(path, method="GET", data=None):
    url = f"{BASE_URL}{path}"
    headers = {"Content-Type": "application/json"}
    payload = json.dumps(data).encode("utf-8") if data is not None else None
    req = urllib.request.Request(url, data=payload, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=5) as resp:
        return json.loads(resp.read().decode("utf-8"))

def test_full_api_foundation():
    print("==========================================================")
    print("   TESTING JARVIS PHASE 2 WEB-FIRST API FOUNDATION        ")
    print("==========================================================")

    # 1. Root & Health Check
    print("\n[1] Probing API Root & Initial Health Check...")
    root = make_req("/")
    print("Root Status:", root.get("status"), "| Version:", root.get("version"))
    assert root["status"] == "ONLINE"

    health = make_req("/api/health")
    print("Health Status:", health.get("status"))
    print("Module Readiness:", health.get("modules"))
    assert health["status"] == "HEALTHY"
    assert health["modules"]["brain_adapter_boundary"] == "INITIALIZED (BOUNDARY ONLY)"

    # 2. Local System Monitoring
    print("\n[2] Probing Local System Monitor Telemetry (/api/system/status)...")
    system_data = make_req("/api/system/status")
    print(f"Telemetry Snapshot: CPU {system_data['cpu']['percent']}%, RAM {system_data['memory']['percent']}%, Disk {system_data['disk']['percent']}%, Host {system_data['os']['hostname']}")
    assert "cpu" in system_data
    assert "memory" in system_data

    # 3. Command Execution & History
    print("\n[3] Probing Command Execution (/api/commands/execute)...")
    cmd_res = make_req("/api/commands/execute", method="POST", data={"command": "terminal"})
    print("Command Result:", cmd_res["message"], "| Process:", cmd_res["target_process"])
    assert cmd_res["success"] is True

    history = make_req("/api/commands/history?limit=5")
    print(f"Command History: {len(history['history'])} logged events found.")
    assert len(history["history"]) > 0

    # 4. Voice Services
    print("\n[4] Probing Voice Services (/api/voice/status & /api/voice/speak)...")
    voice_status = make_req("/api/voice/status")
    print("Voice Engine:", voice_status["engine"], "| State:", voice_status["state"])
    speak_res = make_req("/api/voice/speak", method="POST", data={"text": "Phase 2 web-first architecture verification complete."})
    print("Voice Synthesis Triggered:", speak_res["status"])
    assert speak_res["status"] == "QUEUED"

    # 5. Local Storage (CRUD)
    print("\n[5] Probing Local Storage CRUD (/api/storage)...")
    save_res = make_req("/api/storage", method="POST", data={"key": "system_protocol", "value": "Mark VII Web-First Active"})
    print("Stored Item:", save_res)
    
    get_res = make_req("/api/storage/system_protocol")
    print("Retrieved Item:", get_res["key"], "->", get_res["value"])
    assert get_res["value"] == "Mark VII Web-First Active"

    # 6. Future Brain Integration Adapter (Boundary Only)
    print("\n[6] Probing Future Brain Integration Adapter (/api/brain/info & directive)...")
    brain_info = make_req("/api/brain/info")
    print("Brain Boundary Info:", brain_info["name"], "| Connected:", brain_info["connected"])
    assert brain_info["connected"] is False
    assert brain_info["status"] == "UNINITIALIZED"

    directive_res = make_req("/api/brain/directive", method="POST", data={"directive": "Initialize tactical matrix"})
    print("Boundary Response:", directive_res["status"], "-", directive_res["message"])
    assert directive_res["status"] == "BOUNDARY_READY"
    assert directive_res["metadata"]["attached"] is False

    # 7. Centralized Error Handling Envelope
    print("\n[7] Probing Centralized Error Handling...")
    try:
        make_req("/api/storage/non_existent_key_xyz")
        assert False, "Should have returned 400"
    except urllib.error.HTTPError as e:
        err_body = json.loads(e.read().decode("utf-8"))
        print(f"Expected Error Caught: HTTP {e.code} | Code: {err_body['error']['code']} | Message: {err_body['error']['message']}")
        assert err_body["success"] is False
        assert err_body["error"]["code"] == "KEY_NOT_FOUND"

    print("\n==========================================================")
    print("   ALL PHASE 2 API FOUNDATION TESTS PASSED (100% SUCCESS) ")
    print("==========================================================")

if __name__ == "__main__":
    test_full_api_foundation()
