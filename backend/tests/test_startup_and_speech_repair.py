"""
Permanent Regression Tests for JARVIS Backend Startup, Shadow-Safe Speech Imports,
Lazy Dataset/Training Decoupling, and Fault-Tolerant VoiceService Initialization.
"""

from __future__ import annotations

import subprocess
import sys
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.core.startup_checks import (
    check_dependencies,
    check_hf_datasets_integrity,
    check_python_version,
    run_startup_checks,
)
from backend.modules.voice_service import VoiceService


class TestStartupAndSpeechRepair(unittest.TestCase):
    def test_01_startup_checks_report_structure(self):
        py = check_python_version()
        self.assertTrue(py["supported"])
        deps = check_dependencies()
        self.assertTrue(deps["all_required_present"], f"Missing required packages: {deps['missing_required']}")
        hf = check_hf_datasets_integrity()
        self.assertIn("hf_datasets_available", hf)
        self.assertIn("namespace_shadow_risk_mitigated", hf)

    def test_02_backend_startup_does_not_eagerly_import_datasets_or_training(self):
        # Run in an isolated child interpreter from repository root to observe clean sys.modules
        code = (
            "import sys, backend.app; "
            "assert 'backend.speech.training.kws_trainer' not in sys.modules, 'training loaded eagerly'; "
            "assert 'backend.speech.datasets.speech_commands' not in sys.modules, 'HF builder loaded eagerly'; "
            "print('CLEAN_LAZY_STARTUP_OK')"
        )
        proc = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, check=True)
        self.assertIn("CLEAN_LAZY_STARTUP_OK", proc.stdout)

    def test_03_voice_service_fault_tolerance_when_intelligence_fails(self):
        with patch("backend.modules.voice_service.SpeechIntelligencePipeline", side_effect=RuntimeError("simulated init error")):
            degraded = VoiceService()
            status = degraded.get_status()
            self.assertEqual(status["speech_intelligence_status"], "DEGRADED")
            self.assertIn("simulated init error", status["speech_intelligence_error"])
            self.assertFalse(status["speech_intelligence"]["kws_model_loaded"])

    def test_04_fastapi_health_diagnostics_and_multilingual_voice_routes(self):
        from backend.app import app

        client = TestClient(app)
        health = client.get("/api/health")
        self.assertEqual(health.status_code, 200)
        body = health.json()
        self.assertEqual(body["status"], "HEALTHY")
        self.assertEqual(body["modules"]["voice_services"], "ONLINE")

        diag = client.get("/api/diagnostics")
        self.assertEqual(diag.status_code, 200)
        self.assertTrue(diag.json()["startup_validation"]["ok"])

        vi = client.get("/api/voice/intelligence")
        self.assertEqual(vi.status_code, 200)
        self.assertIn("en-US", vi.json()["supported_stt_languages"])
        self.assertIn("or-IN", vi.json()["supported_stt_languages"])
        self.assertIn("hi-IN", vi.json()["supported_stt_languages"])

        cls_resp = client.post("/api/voice/classify", json={"transcript": "jarvis stop", "language": "en-US"})
        self.assertEqual(cls_resp.status_code, 200)
        self.assertTrue(cls_resp.json()["wake_word"]["detected"])
        self.assertEqual(cls_resp.json()["intent"]["keyword"], "stop")

    def test_05_run_startup_checks_overall_ok(self):
        summary = run_startup_checks()
        self.assertTrue(summary["ok"], summary)


if __name__ == "__main__":
    unittest.main()
