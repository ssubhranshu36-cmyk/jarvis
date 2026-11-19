import urllib.request
import urllib.parse
import urllib.error
import json
import time
import os

BASE_URL = "http://127.0.0.1:8000"

def make_req(path, method="GET", data=None):
    url = f"{BASE_URL}{path}"
    headers = {"Content-Type": "application/json"}
    payload = json.dumps(data).encode("utf-8") if data is not None else None
    req = urllib.request.Request(url, data=payload, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=5) as resp:
        return json.loads(resp.read().decode("utf-8"))

def test_phase8_local_execution_engine():
    print("==========================================================")
    print("   TESTING JARVIS PHASE 8 LOCAL EXECUTION ENGINE          ")
    print("==========================================================")

    # 1. Capabilities Manifest & Zero-Trust Allowlist
    print("\n[1] Verifying Execution Framework Capabilities Manifest...")
    manifest = make_req("/api/execution/manifest")
    assert manifest["security_mode"] == "STRICT_ALLOWLIST"
    assert manifest["ai_brain_isolated"] is True
    assert len(manifest["approved_applications"]) >= 8
    assert len(manifest["approved_system_commands"]) >= 6
    assert len(manifest["permitted_directory_roots"]) >= 1
    print(f"  -> Manifest: {manifest['engine']} v{manifest['version']} (Strict Allowlist Mode Active)")
    print(f"  -> Approved Apps: {len(manifest['approved_applications'])}, System Commands: {len(manifest['approved_system_commands'])}")

    # 2. Opening Approved Applications & Rejecting Unapproved
    print("\n[2] Testing Application Launch & Security Rejections...")
    # Approved app launch
    app_res = make_req("/api/execution/run", method="POST", data={"action": "OPEN_APP", "params": {"app": "calc"}})
    assert app_res["success"] is True
    assert app_res["app"] == "calc"
    print(f"  -> Approved app launch: {app_res['message']} (PID: {app_res['pid']})")

    # Reject unapproved application
    try:
        make_req("/api/execution/run", method="POST", data={"action": "OPEN_APP", "params": {"app": "malicious_hack.exe"}})
        assert False, "Should reject unapproved application"
    except urllib.error.HTTPError as e:
        err = json.loads(e.read().decode())
        assert err["error"]["code"] == "SECURITY_VIOLATION"
        print(f"  -> Unapproved application rejected safely: {err['error']['message']}")

    # 3. Opening Validated Websites & Rejecting Prohibited Schemes/Injections
    print("\n[3] Testing Website Navigation & Scheme Validation...")
    # Valid website
    url_res = make_req("/api/execution/run", method="POST", data={"action": "OPEN_URL", "params": {"url": "https://github.com"}})
    assert url_res["success"] is True
    assert url_res["domain"] == "github.com"
    print(f"  -> Valid URL navigated: {url_res['url']}")

    # Prohibited scheme rejection (file://)
    try:
        make_req("/api/execution/run", method="POST", data={"action": "OPEN_URL", "params": {"url": "file:///C:/Windows/System32"}})
        assert False, "Should reject non-http schemes"
    except urllib.error.HTTPError as e:
        err = json.loads(e.read().decode())
        assert err["error"]["code"] == "SECURITY_VIOLATION"
        print(f"  -> Prohibited scheme rejected: {err['error']['message']}")

    # Shell injection in URL rejection
    try:
        make_req("/api/execution/run", method="POST", data={"action": "OPEN_URL", "params": {"url": "https://google.com; calc.exe"}})
        assert False, "Should reject shell metacharacters in URL"
    except urllib.error.HTTPError as e:
        err = json.loads(e.read().decode())
        assert err["error"]["code"] == "SECURITY_VIOLATION"
        print(f"  -> Shell metacharacter in URL rejected: {err['error']['message']}")

    # 4. Navigating Permitted Directories & Path Traversal Prevention
    print("\n[4] Testing Directory Confinement & Traversal Defenses...")
    # List workspace
    dir_res = make_req("/api/execution/run", method="POST", data={"action": "LIST_DIR", "params": {"path": "."}})
    assert dir_res["success"] is True
    assert dir_res["count"] > 0
    print(f"  -> Permitted directory listed: {dir_res['path']} ({dir_res['count']} entries)")

    # Directory traversal attack rejection (../../..)
    try:
        make_req("/api/execution/run", method="POST", data={"action": "LIST_DIR", "params": {"path": "../../../../../../Windows/System32"}})
        assert False, "Should block directory traversal"
    except urllib.error.HTTPError as e:
        err = json.loads(e.read().decode())
        assert err["error"]["code"] in ("ACCESS_DENIED_PATH", "SECURITY_VIOLATION")
        print(f"  -> Directory traversal blocked: {err['error']['message']}")

    # 5. Reading Permitted Local Files & Type/Size Restrictions
    print("\n[5] Testing Permitted File Reading & Extension Filters...")
    read_res = make_req("/api/execution/run", method="POST", data={"action": "READ_FILE", "params": {"path": "frontend/package.json"}})
    assert read_res["success"] is True
    assert read_res["extension"] == ".json"
    assert read_res["line_count"] > 0
    print(f"  -> Permitted file read: {read_res['name']} ({read_res['line_count']} lines, {read_res['size_bytes']} bytes)")

    # Blocked file extension rejection
    try:
        make_req("/api/execution/run", method="POST", data={"action": "READ_FILE", "params": {"path": ".tools/node/node.exe"}})
        assert False, "Should reject reading .exe binary"
    except urllib.error.HTTPError as e:
        err = json.loads(e.read().decode())
        assert err["error"]["code"] == "SECURITY_VIOLATION"
        print(f"  -> Binary file extension reading rejected: {err['error']['message']}")

    # Sensitive file rejection (.env)
    try:
        make_req("/api/execution/run", method="POST", data={"action": "READ_FILE", "params": {"path": ".env"}})
        assert False, "Should reject reading sensitive .env files"
    except urllib.error.HTTPError as e:
        err = json.loads(e.read().decode())
        assert err["error"]["code"] == "SECURITY_VIOLATION"
        print(f"  -> Sensitive credential file reading rejected: {err['error']['message']}")

    # 6. Approved File Operations & Confirmation Guard
    print("\n[6] Testing File Operations & Confirmation Guard on Destructive Actions...")
    test_file_path = "backend/tests/_phase8_audit_test.txt"

    # 6a. CREATE file (non-destructive)
    create_res = make_req("/api/execution/run", method="POST", data={
        "action": "FILE_OP",
        "params": {"operation": "CREATE", "target": test_file_path, "content": "PHASE 8 AUDIT LOG TEST LINE 1\n"}
    })
    assert create_res["success"] is True
    print(f"  -> Non-destructive CREATE: {create_res['message']}")

    # 6b. APPEND to file (non-destructive)
    append_res = make_req("/api/execution/run", method="POST", data={
        "action": "FILE_OP",
        "params": {"operation": "APPEND", "target": test_file_path, "content": "PHASE 8 AUDIT LOG TEST LINE 2\n"}
    })
    assert append_res["success"] is True
    print(f"  -> Non-destructive APPEND: {append_res['message']}")

    # 6c. DELETE without confirmation -> MUST require confirmation
    del_res = make_req("/api/execution/run", method="POST", data={
        "action": "FILE_OP",
        "params": {"operation": "DELETE", "target": test_file_path},
        "confirmed": False
    })
    assert del_res["requires_confirmation"] is True
    assert del_res["status"] == "CONFIRMATION_REQUIRED"
    token = del_res["confirmation_token"]
    assert token.startswith("CONFIRM_DELETE_")
    print(f"  -> Destructive DELETE blocked pending confirmation: Token {token}")

    # Verify file is still present on disk
    assert os.path.exists(test_file_path), "File must NOT be deleted before confirmation"

    # 6d. Confirm destructive operation with valid token
    confirm_res = make_req("/api/execution/confirm", method="POST", data={"token": token, "approved": True})
    assert confirm_res["success"] is True
    assert confirm_res["confirmed"] is True
    print(f"  -> Confirmed destructive DELETE executed: {confirm_res['message']}")

    # Verify file is now deleted
    assert not os.path.exists(test_file_path), "File must be deleted after explicit confirmation"

    # 6e. Re-using token or invalid token rejection
    try:
        make_req("/api/execution/confirm", method="POST", data={"token": token, "approved": True})
        assert False, "Should reject consumed/invalid confirmation token"
    except urllib.error.HTTPError as e:
        err = json.loads(e.read().decode())
        assert err["error"]["code"] == "SECURITY_VIOLATION"
        print(f"  -> Consumed token rejected safely: {err['error']['message']}")

    # 7. Running Explicitly Allowlisted System Commands
    print("\n[7] Testing Allowlisted System Commands & Shell Injection Defenses...")
    # Allowed system command: hostname
    host_res = make_req("/api/execution/run", method="POST", data={"action": "SYSTEM_CMD", "params": {"command": "hostname"}})
    assert host_res["success"] is True
    assert host_res["exit_code"] == 0
    print(f"  -> Allowlisted command 'hostname': {host_res['stdout']} (exit 0)")

    # Allowed system command: whoami
    user_res = make_req("/api/execution/run", method="POST", data={"action": "SYSTEM_CMD", "params": {"command": "whoami"}})
    assert user_res["success"] is True
    print(f"  -> Allowlisted command 'whoami': {user_res['stdout']}")

    # Reject unallowlisted command (e.g. format / net user / curl)
    try:
        make_req("/api/execution/run", method="POST", data={"action": "SYSTEM_CMD", "params": {"command": "curl"}})
        assert False, "Should reject unallowlisted command"
    except urllib.error.HTTPError as e:
        err = json.loads(e.read().decode())
        assert err["error"]["code"] == "SECURITY_VIOLATION"
        print(f"  -> Unallowlisted system command rejected: {err['error']['message']}")

    # Reject shell injection characters in command
    try:
        make_req("/api/execution/run", method="POST", data={"action": "SYSTEM_CMD", "params": {"command": "hostname; echo hacked"}})
        assert False, "Should reject shell metacharacters in command name"
    except urllib.error.HTTPError as e:
        err = json.loads(e.read().decode())
        assert err["error"]["code"] == "SECURITY_VIOLATION"
        print(f"  -> Metacharacters in system command rejected: {err['error']['message']}")

    # 8. Deterministic Natural Directive Resolver (No Model-Generated Arbitrary Execution)
    print("\n[8] Testing Deterministic Natural Directive Parsing & Safety...")
    dir_run = make_req("/api/execution/run", method="POST", data={"directive": "open notepad"})
    assert dir_run["success"] is True
    assert dir_run["app"] == "notepad"
    print(f"  -> Directive 'open notepad' mapped deterministically: {dir_run['message']}")

    # Reject arbitrary unsafe directive string
    try:
        make_req("/api/execution/run", method="POST", data={"directive": "rm -rf / && format C:"})
        assert False, "Should reject arbitrary dangerous directive"
    except urllib.error.HTTPError as e:
        err = json.loads(e.read().decode())
        assert err["error"]["code"] == "SECURITY_VIOLATION"
        print(f"  -> Dangerous directive string rejected: {err['error']['message']}")

    # 9. Persistent SQLite Execution Audit Log
    print("\n[9] Verifying Persistent SQLite Execution Audit Trail...")
    audit_data = make_req("/api/execution/audit?limit=15")
    audits = audit_data["audit"]
    assert len(audits) >= 5, "Audit log must contain recorded executions"
    print(f"  -> Retrieved {len(audits)} immutable audit records from SQLite:")
    for a in audits[:3]:
        status_txt = "SUCCESS" if a["success"] else "DENIED"
        print(f"     * [{a['timestamp'][11:19]}] Action: {a['action']} | Target: {a['target']} | Status: {status_txt} | Latency: {a['execution_time_ms']}ms")

    # 10. Real-Time WebSocket Action Dispatch & Event Bus
    print("\n[10] Verifying Real-Time WebSocket Action Execution...")
    import asyncio
    import websockets

    async def test_ws_action():
        async with websockets.connect("ws://127.0.0.1:8000/ws/events") as ws:
            # Send allowlisted EXECUTE_ACTION
            await ws.send(json.dumps({
                "action": "EXECUTE_ACTION",
                "payload": {"action": "SYSTEM_CMD", "params": {"command": "hostname"}}
            }))
            raw_res = await asyncio.wait_for(ws.recv(), timeout=3)
            res = json.loads(raw_res)
            assert res["type"] == "ACTION_RESULT"
            assert res["data"]["success"] is True
            assert res["data"]["command"] == "hostname"
            print(f"  -> WebSocket /ws/events EXECUTE_ACTION: {res['data']['stdout']} (success)")

    asyncio.run(test_ws_action())

    print("\n==========================================================")
    print("   ALL PHASE 8 LOCAL EXECUTION ENGINE TESTS PASSED!       ")
    print("==========================================================")

if __name__ == "__main__":
    test_phase8_local_execution_engine()
