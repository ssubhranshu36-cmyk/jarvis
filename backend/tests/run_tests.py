import sys
import os
import asyncio
from pathlib import Path

# Add project root to sys.path
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

from backend.core.config import settings
from backend.modules.system_monitor import system_monitor
from backend.modules.local_storage import local_storage
from backend.modules.command_executor import command_executor
from backend.modules.voice_service import voice_service
from backend.adapters.brain_adapter import brain_adapter

def run_tests():
    print("--- 1. Testing Config ---")
    assert settings.HOST == "127.0.0.1"
    assert settings.PORT == 8000
    print("Config OK!")

    print("\n--- 2. Testing System Monitor ---")
    telemetry = system_monitor.get_telemetry_snapshot()
    assert "cpu" in telemetry
    assert "memory" in telemetry
    print(f"System Monitor OK: CPU {telemetry['cpu']['percent']}%, RAM {telemetry['memory']['percent']}%")

    print("\n--- 3. Testing Local Storage ---")
    local_storage.set("phase2_test", "verified")
    item = local_storage.get("phase2_test")
    assert item is not None and item["value"] == "verified"
    local_storage.log_command("test_cmd", True, "test log")
    history = local_storage.get_command_history(5)
    assert len(history) > 0
    local_storage.delete("phase2_test")
    print("Local Storage OK!")

    print("\n--- 4. Testing Command Executor ---")
    assert command_executor.enabled
    res = command_executor.execute_command("calculator", dry_run=True)
    assert res["success"]
    assert res["target_process"] == "calc.exe"
    print(f"Command Executor OK: {res['message']}")

    print("\n--- 5. Testing Voice Service ---")
    v_stat = voice_service.get_status()
    assert "engine" in v_stat
    print(f"Voice Service OK: {v_stat['engine']}")

    print("\n--- 6. Testing Brain Adapter Boundary ---")
    info = brain_adapter.get_model_info()
    assert not info["connected"]
    assert info["status"] == "UNINITIALIZED"
    resp = asyncio.run(brain_adapter.process_directive("Test boundary"))
    assert resp.status == "BOUNDARY_READY"
    assert not resp.metadata["attached"]
    print(f"Brain Adapter Boundary OK: {resp.status} - '{resp.message}'")

    print("\n>>> ALL FOUNDATION TESTS PASSED SUCCESSFULLY! <<<")

if __name__ == "__main__":
    run_tests()
