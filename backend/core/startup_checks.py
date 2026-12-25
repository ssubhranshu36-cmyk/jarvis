"""
Permanent JARVIS Backend Startup & Speech Environment Validation.

Validates:
- Python interpreter version compatibility (recommends 3.11 / 3.12)
- Required runtime & ML dependencies
- Hugging Face `datasets` import integrity (detects namespace shadowing vs missing install)
- Speech intelligence module initialization
- FastAPI application & `/api/health` readiness
"""

from __future__ import annotations

import importlib
import json
import sys
from typing import Any, Dict, List, Optional


REQUIRED_PACKAGES = (
    "fastapi",
    "uvicorn",
    "pydantic",
    "dotenv",
    "yaml",
    "psutil",
    "websockets",
    "numpy",
    "torch",
)

OPTIONAL_SPEECH_PACKAGES = (
    "av",
    "huggingface_hub",
    "pyarrow",
)


def check_python_version() -> Dict[str, Any]:
    ver = sys.version_info
    version_str = f"{ver.major}.{ver.minor}.{ver.micro}"
    supported = (ver.major, ver.minor) >= (3, 11)
    recommended = (ver.major, ver.minor) in ((3, 11), (3, 12))
    return {
        "version": version_str,
        "executable": sys.executable,
        "supported": supported,
        "recommended_3_11_or_3_12": recommended,
        "note": (
            "Stable recommended Python runtime."
            if recommended
            else "Running outside Python 3.11/3.12; verify native ML wheel compatibility."
        ),
    }


def check_dependencies() -> Dict[str, Any]:
    installed: Dict[str, str] = {}
    missing_required: List[str] = []
    missing_optional: List[str] = []

    for pkg in REQUIRED_PACKAGES:
        try:
            mod = importlib.import_module(pkg)
            installed[pkg] = str(getattr(mod, "__version__", "installed"))
        except Exception:
            missing_required.append(pkg)

    for pkg in OPTIONAL_SPEECH_PACKAGES:
        try:
            mod = importlib.import_module(pkg)
            installed[pkg] = str(getattr(mod, "__version__", "installed"))
        except Exception:
            missing_optional.append(pkg)

    return {
        "all_required_present": len(missing_required) == 0,
        "installed": installed,
        "missing_required": missing_required,
        "missing_optional": missing_optional,
    }


def check_hf_datasets_integrity() -> Dict[str, Any]:
    """Probes Hugging Face `datasets` while detecting local `./datasets/` namespace shadowing."""
    from pathlib import Path

    repo_root = Path(__file__).resolve().parent.parent.parent
    local_shadow_dir = repo_root / "datasets"
    shadow_risk = local_shadow_dir.is_dir() and not (local_shadow_dir / "__init__.py").is_file()

    from backend.speech.datasets.speech_commands import (
        HAS_HF_DATASETS,
        HF_DATASETS_ERROR,
        datasets as hf_datasets_mod,
    )

    return {
        "local_datasets_dir_exists": local_shadow_dir.is_dir(),
        "namespace_shadow_risk_mitigated": shadow_risk,
        "hf_datasets_available": HAS_HF_DATASETS,
        "hf_datasets_version": getattr(hf_datasets_mod, "__version__", None) if hf_datasets_mod else None,
        "hf_datasets_file": getattr(hf_datasets_mod, "__file__", None) if hf_datasets_mod else None,
        "builder_config_available": bool(hf_datasets_mod and hasattr(hf_datasets_mod, "BuilderConfig")),
        "diagnostic": HF_DATASETS_ERROR,
    }


def run_startup_checks(voice_service_instance: Optional[Any] = None) -> Dict[str, Any]:
    py_info = check_python_version()
    deps = check_dependencies()
    hf_check = check_hf_datasets_integrity()

    if voice_service_instance is None:
        from backend.modules.voice_service import voice_service as vs

        voice_service_instance = vs

    v_status = voice_service_instance.get_status()
    speech_ok = v_status.get("speech_intelligence_status") == "ONLINE"
    overall_ok = py_info["supported"] and deps["all_required_present"] and speech_ok

    return {
        "ok": overall_ok,
        "python": py_info,
        "dependencies": deps,
        "hf_datasets": hf_check,
        "speech_module": {
            "status": v_status.get("speech_intelligence_status"),
            "error": v_status.get("speech_intelligence_error"),
            "engine": v_status.get("engine"),
        },
    }


def main() -> None:
    report = run_startup_checks()
    try:
        from fastapi.testclient import TestClient
        from backend.app import app

        client = TestClient(app)
        resp = client.get("/api/health")
        report["fastapi_app_ok"] = True
        report["health_endpoint"] = {
            "status_code": resp.status_code,
            "body": resp.json(),
        }
        report["ok"] = bool(report["ok"] and resp.status_code == 200 and resp.json().get("status") == "HEALTHY")
    except Exception as exc:
        report["fastapi_app_ok"] = False
        report["health_endpoint"] = {"error": str(exc)}
        report["ok"] = False

    print(json.dumps(report, indent=2))
    if not report["ok"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
