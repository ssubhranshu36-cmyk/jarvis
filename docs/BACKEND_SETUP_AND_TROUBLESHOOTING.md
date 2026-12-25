# JARVIS Backend Environment Setup & Troubleshooting Guide (Windows)

## 1. Root Cause Summary (`AttributeError: module 'datasets' has no attribute 'BuilderConfig'`)

Historically, launching `uvicorn backend.app:app` from `C:\Users\MSI PC\jarvis` failed during startup in `backend/speech/datasets/speech_commands.py` with:

```text
AttributeError: module 'datasets' has no attribute 'BuilderConfig'
```

Three factors combined to trigger this crash:
1. **Local Directory Shadowing (PEP 420 Namespace Package):** The repository contains a data directory `./datasets/` (used by `datasets/mlcommons/ml_spoken_words/`). Because CWD is on `sys.path[0]`, `import datasets` resolved to the empty local namespace folder `_NamespacePath(['...\datasets'])` instead of Hugging Face's installed `datasets` package.
2. **Incomplete Import Guard & Eager Startup Chain:** `backend/app.py` -> `voice_service.py` -> `backend/speech/intelligence.py` -> `backend/speech/__init__.py` -> `backend/speech/datasets/__init__.py` -> `speech_commands.py` eagerly executed `class SpeechCommandsConfig(datasets.BuilderConfig)` during API server startup even when only inference was required.
3. **Python 3.14 & `datasets >= 4.x` Ecosystem Drift:** Running Python 3.14 lacked clean binary alignment with script-based Hugging Face `datasets==3.6.0` (`BuilderConfig` / `GeneratorBasedBuilder` script loading) and PyArrow wheels.

## 2. Permanent Architectural Fixes Implemented

- **Stable Python 3.12 Virtual Environment (`.venv312`):** Installed Python `3.12.10` and pinned exact compatible dependencies (`datasets==3.6.0`, `pyarrow==20.0.0`, `huggingface_hub==0.36.2`, `torch==2.5.1+cpu`, `fastapi==0.168.4`, `uvicorn==0.58.0`) in root `requirements.txt`.
- **Decoupled Inference vs Dataset/Training Imports:**
  - Pure vocabulary constants live in `backend/speech/constants.py`.
  - Pure NumPy/WAV DSP helpers live in `backend/speech/audio_utils.py`.
  - `backend/speech/__init__.py` and `backend/speech/datasets/__init__.py` use lazy `__getattr__` exports so `VoiceService` and `SpeechIntelligencePipeline` start without importing `datasets` or training code.
- **Shadow-Safe Hugging Face Probe (`backend/speech/datasets/speech_commands.py`):** `_import_hf_datasets()` filters out any `sys.path` directory containing a data-only `datasets/` folder, clears any poisoned namespace entry, and validates `__file__`, `BuilderConfig`, and `GeneratorBasedBuilder`.
- **Fault-Tolerant Speech Initialization (`backend/modules/voice_service.py`):** Logs and exposes `speech_intelligence_status` (`ONLINE` / `DEGRADED`) and `speech_intelligence_error` cleanly instead of silently hiding failures or crashing API startup.
- **Startup Validation (`backend/core/startup_checks.py`):** Verifies Python version, runtime dependencies, HF `datasets` import integrity, `VoiceService`, FastAPI app, and `/api/health`.

---

## 3. Reproducible Fresh Windows Installation

Run from the repository root (`jarvis\`):

```powershell
# 1. Ensure Python 3.12 is installed (example via winget)
winget install --id Python.Python.3.12 --source winget -e --accept-package-agreements --accept-source-agreements

# 2. Create a clean Python 3.12 virtual environment
python -m venv .venv312
# (If multiple Pythons are installed, use: & "$env:LOCALAPPDATA\Programs\Python\Python312\python.exe" -m venv .venv312)

# 3. Install pinned runtime & speech dependencies
.\.venv312\Scripts\python.exe -m pip install --upgrade pip
.\.venv312\Scripts\python.exe -m pip install --default-timeout=300 --retries 10 -r requirements.txt

# 4. Validate startup checks & /api/health
.\.venv312\Scripts\python.exe -m backend.core.startup_checks

# 5. Start the FastAPI backend (or both frontend + backend with `npm run dev`)
.\scripts\run_web_backend.ps1
```

---

## 4. Verification & Troubleshooting

| Symptom | Cause | Resolution |
| :--- | :--- | :--- |
| `AttributeError: module 'datasets' has no attribute 'BuilderConfig'` | Local `./datasets/` directory shadowed `import datasets` or `datasets >= 4.0` was installed | Run inside `.venv312` (`datasets==3.6.0`) and ensure updated `backend/speech/datasets/speech_commands.py` + lazy `__init__.py` are present |
| `Speech intelligence status: DEGRADED` in `/api/voice/status` | Missing runtime ML package or corrupt `.pt` checkpoint | Run `.\.venv312\Scripts\python.exe -m backend.core.startup_checks` and inspect `speech_module.error` and `hf_datasets.diagnostic` |
| Backend starts with system Python 3.14 instead of `.venv312` | Launcher script pointing to global `python` or missing `.venv312` | Use `npm run dev` (`scripts/dev.mjs`) or `.\scripts\run_web_backend.ps1`, both of which prioritize `.venv312\Scripts\python.exe` |
| PyTorch wheel download times out (`ReadTimeoutError`) | Large CPU wheel (>200 MB) on slow connection | Pass `--default-timeout=300 --retries 10` to `pip install -r requirements.txt` |
