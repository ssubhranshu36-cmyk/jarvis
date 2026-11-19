import sys
import os
import unittest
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

class TestJarvisFoundation(unittest.TestCase):

    def test_01_config_and_environment(self):
        print("\n[TEST] 1. Config & Environment:")
        self.assertIsNotNone(settings.HOST)
        self.assertEqual(settings.PORT, 8000)
        self.assertTrue(len(settings.CORS_ORIGINS) > 0)
        print(" -> Environment variables loaded successfully.")

    def test_02_system_monitor(self):
        print("\n[TEST] 2. Local System Monitor:")
        telemetry = system_monitor.get_telemetry_snapshot()
        self.assertIn("cpu", telemetry)
        self.assertIn("memory", telemetry)
        self.assertIn("battery", telemetry)
        self.assertIn("os", telemetry)
        print(f" -> Telemetry: CPU={telemetry['cpu']['percent']}%, RAM={telemetry['memory']['percent']}%, OS={telemetry['os']['system']}")

    def test_03_local_storage(self):
        print("\n[TEST] 3. Local Storage:")
        # Set
        res_set = local_storage.set("phase2_test_key", "active_v2")
        self.assertEqual(res_set["key"], "phase2_test_key")
        
        # Get
        res_get = local_storage.get("phase2_test_key")
        self.assertIsNotNone(res_get)
        self.assertEqual(res_get["value"], "active_v2")

        # Command logging
        local_storage.log_command("test_command", True, "Test execution")
        history = local_storage.get_command_history(5)
        self.assertTrue(len(history) > 0)
        
        # Cleanup
        local_storage.delete("phase2_test_key")
        print(" -> Local storage CRUD and command logging verified.")

    def test_04_command_executor(self):
        print("\n[TEST] 4. Command Executor:")
        self.assertTrue(command_executor.enabled)
        # Test command resolution
        res = command_executor.execute_command("echo JARVIS_ACTIVE")
        self.assertTrue(res["success"])
        self.assertIn("echo", res["target_process"])
        print(f" -> Command executed: {res['message']}")

    def test_05_voice_service(self):
        print("\n[TEST] 5. Voice Services:")
        status = voice_service.get_status()
        self.assertIn("engine", status)
        self.assertFalse(status["is_speaking"])
        print(f" -> Voice Engine: {status['engine']}, State={status['state']}")

    def test_06_brain_adapter_boundary(self):
        print("\n[TEST] 6. Future Brain Integration Adapter Boundary:")
        info = brain_adapter.get_model_info()
        self.assertFalse(info["connected"])
        self.assertEqual(info["status"], "UNINITIALIZED")
        self.assertEqual(info["name"], "EmptyBrainAdapterBoundary")

        # Verify it is an empty integration boundary only (no AI brain)
        import asyncio
        resp = asyncio.run(brain_adapter.process_directive("Initialize matrix"))
        self.assertEqual(resp.status, "BOUNDARY_READY")
        self.assertFalse(resp.metadata["attached"])
        print(f" -> Brain Boundary Status: {resp.status} - '{resp.message}'")

if __name__ == "__main__":
    unittest.main()
