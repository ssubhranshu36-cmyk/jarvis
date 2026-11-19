import urllib.request
import urllib.parse
import urllib.error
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

def test_phase7_backend_and_system_monitor():
    print("==========================================================")
    print("   TESTING JARVIS PHASE 7 BACKEND & SYSTEM MONITOR        ")
    print("==========================================================")

    # 1. Root & Health Check
    print("\n[1] Verifying Backend Health & Status Endpoints...")
    health = make_req("/api/health")
    assert health["status"] == "HEALTHY", f"Unexpected health status: {health['status']}"
    assert health["modules"]["system_monitoring"] == "ONLINE"
    assert health["modules"]["brain_adapter_boundary"] == "INITIALIZED (BOUNDARY ONLY)"
    print("  -> Health Check: HEALTHY | Modules:", list(health["modules"].keys()))

    # 2. Genuine Telemetry Snapshot
    print("\n[2] Verifying Genuine Telemetry Snapshot (/api/system/status)...")
    telemetry = make_req("/api/system/status")
    assert telemetry["status"] == "ONLINE"
    assert "cpu" in telemetry
    assert "memory" in telemetry
    assert "disk" in telemetry
    assert "network" in telemetry
    assert "processes" in telemetry
    assert "os" in telemetry

    # Detailed CPU checks
    cpu = telemetry["cpu"]
    print(f"  -> CPU: {cpu['percent']}% load across {cpu['cores_logical']} logical cores ({cpu['frequency_mhz']} MHz)")
    assert cpu["cores_logical"] >= 1
    assert isinstance(cpu["per_core"], list)
    assert len(cpu["per_core"]) == cpu["cores_logical"]

    # Detailed Memory checks
    mem = telemetry["memory"]
    print(f"  -> RAM: {mem['used_gb']} GB used of {mem['total_gb']} GB ({mem['percent']}%) | Swap: {mem['swap_used_gb']} GB / {mem['swap_total_gb']} GB")
    assert mem["total_gb"] > 0
    assert 0 <= mem["percent"] <= 100

    # 3. Running Processes Sampling
    print("\n[3] Verifying Genuine Process Sampling (/api/system/processes)...")
    procs_data = make_req("/api/system/processes?limit=10")
    procs = procs_data["processes"]
    assert isinstance(procs, list)
    assert len(procs) > 0, "Process list should not be empty"
    print(f"  -> Sampled {len(procs)} processes. Top process: PID {procs[0]['pid']} - {procs[0]['name']} ({procs[0]['memory_percent']}% RAM)")
    for p in procs:
        assert "pid" in p
        assert "name" in p
        assert "memory_percent" in p
        assert "cpu_percent" in p
        assert "status" in p

    # 4. Multi-Drive Disks Discovery
    print("\n[4] Verifying Disks & Partitions Discovery (/api/system/disks)...")
    disks_data = make_req("/api/system/disks")
    parts = disks_data["partitions"]
    assert isinstance(parts, list)
    assert len(parts) > 0, "At least one drive partition must be discovered"
    print(f"  -> Discovered {len(parts)} partitions:")
    for part in parts:
        print(f"     * Mount: {part['mountpoint']} | FSType: {part['fstype']} | Total: {part['total_gb']} GB | Free: {part['free_gb']} GB")
        assert part["total_gb"] > 0
        assert 0 <= part["percent"] <= 100

    # 5. Network Adapters & Throughput
    print("\n[5] Verifying Network Adapters & Throughput (/api/system/network)...")
    net_data = make_req("/api/system/network")
    network = net_data["network"]
    assert "bytes_sent_mb" in network
    assert "bytes_recv_mb" in network
    assert "interfaces" in network
    print(f"  -> Network Throughput: {network['bytes_sent_mb']} MB sent, {network['bytes_recv_mb']} MB received")
    print(f"  -> Active Adapters count: {len(network['interfaces'])}")

    # 6. Diagnostics Logs Buffer
    print("\n[6] Verifying System Diagnostics Logs (/api/system/logs)...")
    logs_data = make_req("/api/system/logs")
    logs = logs_data["logs"]
    assert isinstance(logs, list)
    print(f"  -> Diagnostic Log Entries: {len(logs)} entries retrieved.")

    # 7. Persistence Check (SQLite Storage & Command History)
    print("\n[7] Verifying SQLite Persistence for Audit & Commands...")
    cmd_exec = make_req("/api/commands/execute", method="POST", data={"command": "powershell"})
    assert cmd_exec["success"] is True
    history = make_req("/api/commands/history?limit=10")
    assert any(h["command"] == "powershell" for h in history["history"])
    print("  -> Command execution and audit logging persisted successfully in SQLite.")

    # 8. Boundary Verification (No AI Brain Created)
    print("\n[8] Verifying AI Brain Boundary Isolation...")
    brain_info = make_req("/api/brain/info")
    assert brain_info["connected"] is False
    assert brain_info["status"] == "UNINITIALIZED"
    print("  -> Brain Adapter Isolation Confirmed: Boundary scaffold only.")

    # 9. Centralized Error Handling Check
    print("\n[9] Verifying Validation & Centralized Error Handling...")
    try:
        make_req("/api/system/processes?limit=999")
        assert False, "Should fail with HTTP 422 for limit out of bounds"
    except urllib.error.HTTPError as e:
        assert e.code == 422
        print("  -> Caught expected HTTP 422 for out-of-bounds parameter.")

    # 10. Real-Time WebSocket Telemetry & Event Stream
    print("\n[10] Verifying Real-Time WebSocket Communication (/ws/telemetry & /ws/events)...")
    import asyncio
    import websockets

    async def test_websockets():
        # Test /ws/telemetry
        async with websockets.connect("ws://127.0.0.1:8000/ws/telemetry") as ws_telem:
            raw_msg = await asyncio.wait_for(ws_telem.recv(), timeout=4)
            data = json.loads(raw_msg)
            assert data["type"] == "TELEMETRY_UPDATE"
            assert "cpu" in data["data"]
            assert "memory" in data["data"]
            print(f"  -> WebSocket /ws/telemetry: Received frame ({data['data']['cpu']['percent']}% CPU, {data['data']['memory']['percent']}% RAM)")

        # Test /ws/events
        async with websockets.connect("ws://127.0.0.1:8000/ws/events") as ws_events:
            await ws_events.send(json.dumps({"action": "PING"}))
            raw_pong = await asyncio.wait_for(ws_events.recv(), timeout=3)
            pong = json.loads(raw_pong)
            assert pong["type"] == "PONG"
            print("  -> WebSocket /ws/events: Received PONG handshake successfully.")

    asyncio.run(test_websockets())

    print("\n==========================================================")
    print("   ALL PHASE 7 BACKEND & SYSTEM MONITOR TESTS PASSED!     ")
    print("==========================================================")

if __name__ == "__main__":
    test_phase7_backend_and_system_monitor()
