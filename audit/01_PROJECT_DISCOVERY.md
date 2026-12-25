# 01 — Project Discovery Report

## 1. Project Identity & Purpose
- **Project Name:** J.A.R.V.I.S. (Just A Rather Very Intelligent System) + JARVIS-BRAIN (`VERSION`: `1.6.0`; sub-apps report `1.0.0` / `2.0.0`).
- **Stated Purpose:** An Iron Man-inspired personal AI assistant ecosystem spanning Web, Windows Desktop, Android HUD, and a standalone local LLM model development/training workstation (`JARVIS-BRAIN`).
- **Actual Repository State:** A multi-phase monorepo containing both active web-first modules (`backend/`, `frontend/`), a fresh local LLM dev environment (`JARVIS-BRAIN/`), an earlier cross-device hub (`JARVIS_Backend/`, `JARVIS_Desktop/`, `JARVIS_Android/`), a standalone PySide6 desktop GUI (`JARVIS_Windows/`), a static Stitch design export (`web/`), and GSD agent workflow scaffolding (`.agent/`, `.agents/`, `.gsd/`, `adapters/`, `scripts/`).

---

## 2. Codebase Size & Directory Inventory

Excluding `.git`, `node_modules`, `dist`, `__pycache__`, `.tools`, `.venv`, `.gradle`, and `build`:

| Subsystem | Files | Non-Binary LOC | Primary Languages / Stack | Entry Points |
| :--- | :---: | :---: | :--- | :--- |
| `backend/` | 19 | 2,930 | Python (FastAPI, Uvicorn, Pydantic, psutil, sqlite3) | `backend/app.py` (Port `8000`) |
| `frontend/` | 55 | 10,879 | JS/JSX (React 18, Vite 5.4, Three.js, R3F, Framer Motion) | `frontend/src/main.jsx` -> `App.jsx` (Port `5173`) |
| `JARVIS-BRAIN/` | 56 | 5,499 | Python (PyTorch 2.15, FastAPI, PyYAML) + React 18 / Vite 5.4 | `JARVIS-BRAIN/backend/main.py` (Port `8000`), `JARVIS-BRAIN/dashboard/src/main.jsx` (Port `5173`) |
| `JARVIS_Backend/` | 8 | 1,300 | Python (FastAPI, Uvicorn, psutil, sqlite3) | `JARVIS_Backend/app.py` (Port `8000`) |
| `JARVIS_Desktop/` | 17 | 2,737 | Kotlin JVM (Jetpack Compose Multiplatform 1.6.11, Gradle) | `JARVIS_Desktop/.../Main.kt` |
| `JARVIS_Android/` | 15 | 992 | Kotlin Android SDK (compileSdk 34, minSdk 26, Gradle) | `JARVIS_Android/.../MainActivity.kt` |
| `JARVIS_Windows/` | 1 | 642 | Python (PySide6 Qt6) | `JARVIS_Windows/main.py` |
| `scripts/` | 43 | 2,517 | PowerShell (35 `.ps1`), Bash (8 `.sh`) | `scripts/start_web_architecture.ps1`, `scripts/start_jarvis_full.ps1`, `scripts/validate-all.ps1` |
| `web/` | 1 | 855 | Static HTML + inline CSS/JS + Tailwind CDN | `web/index.html` |

---

## 3. Technology Stack Breakdown

### 3.1 Backend Frameworks & Runtimes
- **Python Runtime (Observed):** Python 3.14 (Windows amd64) with PyTorch `2.15.0+cpu`, NumPy `2.5.5`, FastAPI, Uvicorn, Pydantic, PyYAML, `psutil`, `websockets`, `python-multipart`.
- **Three Distinct FastAPI Backends:**
  1. `backend/app.py` — JARVIS Web-First Core (`2.0.0`): telemetry WebSockets (`/ws/telemetry`, `/ws/events`), system monitor, legacy `CommandExecutor`, Phase 8 `ExecutionEngine`, Windows SAPI TTS (`VoiceService`), SQLite `LocalStorage`, and `EmptyBrainAdapter`.
  2. `JARVIS-BRAIN/backend/main.py` — AI Development Workstation API (`1.0.0`): datasets, BPE tokenizer, transformer model parameter estimator/initializer, manual training controller, evaluation, checkpoints, experiments, and `/ws/training`.
  3. `JARVIS_Backend/app.py` — Cross-Device Sync Hub (`2.0.0`): token auth (`X-Jarvis-Token` / Bearer), SSE chat streaming (`/api/chat/stream`), rule-based `ai_engine.py`, device registration/heartbeat/sync, cross-device memory & settings.

### 3.2 Frontend & Client Frameworks
- **Web HUD (`frontend/`):** React `^18.3.1`, Vite `^5.4.11`, `@react-three/fiber ^8.17.10`, `three ^0.187.0`, `framer-motion ^14.14.0`. Uses Tailwind via CDN (`frontend/index.html`) plus custom CSS (`frontend/src/styles/stitch.css`, `hud.css`).
- **Brain Dashboard (`JARVIS-BRAIN/dashboard/`):** React `^18.3.1`, Vite `^5.4.11`, `lucide-react ^0.468.0`, Tailwind via CDN (`JARVIS-BRAIN/dashboard/index.html`), custom CSS (`index.css`).
- **Desktop (`JARVIS_Desktop/`):** Kotlin `1.9.24`, JetBrains Compose `1.6.11`, Material3, Coroutines `1.8.1`, `org.json:json:20240303`, `java.net.http.HttpClient`.
- **Android (`JARVIS_Android/`):** Kotlin Android, AppCompat `1.7.0`, Material `1.12.0`, `activity-ktx:1.9.0`, `HttpURLConnection`, Android Canvas, `SensorManager`, `SpeechRecognizer`.
- **Windows Prototype (`JARVIS_Windows/main.py`):** PySide6 Qt Widgets / `QPainter`.

---

## 4. Dependency Management, Configurations & Environment Variables

| Item | Location | Observations |
| :--- | :--- | :--- |
| `backend/` deps | **MISSING** | No `backend/requirements.txt` or root `requirements.txt` exists (`dotenv`, `fastapi`, `uvicorn`, `psutil`, `pydantic`, `websockets` assumed pre-installed). |
| `JARVIS_Backend/` deps | **MISSING** | No `JARVIS_Backend/requirements.txt` exists. |
| `JARVIS-BRAIN/` deps | `JARVIS-BRAIN/requirements.txt` | Lists `torch`, `numpy`, `fastapi`, `uvicorn[standard]`, `pydantic`, `pyyaml`, `psutil`, `websockets`, `python-multipart`. |
| `frontend/` deps | `frontend/package.json` + `package-lock.json` | Also an anomalous root `package-lock.json` (85 bytes) exists at repo root. |
| `JARVIS-BRAIN/dashboard/` deps | `JARVIS-BRAIN/dashboard/package.json` + `package-lock.json` | Separate React/Vite workspace. |
| `.env` config | `backend/.env` | Sets `JARVIS_ENV=development`, `HOST=127.0.0.1`, `PORT=8000`, `FRONTEND_PORT=5173`, `LOG_LEVEL=INFO`, hardcoded Windows path `STORAGE_DB_PATH=c:/Users/MSI PC/jarvis/backend/jarvis_storage.db`, `VOICE_RATE=175`, `VOICE_VOLUME=100`, `ENABLE_SYSTEM_EXECUTION=true`, `CORS_ORIGINS`. No real API keys or secrets present. |
| YAML configs | `JARVIS-BRAIN/configs/*.yaml` | `model_config.yaml`, `training_config.yaml`, `tokenizer_config.yaml`. |
| Android local config | `JARVIS_Android/local.properties` | Local Android SDK path configuration (excluded in `.gitignore`, present locally). |

---

## 5. Databases & Storage Technologies
1. `backend/jarvis_storage.db` (SQLite 3): `kv_store` (1 row), `command_history` (23 rows), `system_settings` (0 rows), `execution_audit_log` (48 rows).
2. `JARVIS-BRAIN/brain.db` (SQLite 3): `experiments` (0 rows), `training_runs` (0 rows), `checkpoints` (0 rows), `evaluations` (0 rows).
3. `JARVIS_Backend/jarvis_memory.db` (SQLite 3): `users` (1 row), `devices` (4 rows), `interactions` (8 rows), `memories` (5 rows), `settings` (8 rows).
4. Client-side Storage: `localStorage` (`jarvis_voice_config` in `frontend/`), `SharedPreferences` (`jarvis_offline_cache` in `JARVIS_Android/`), in-memory offline queues (`JARVIS_Desktop/`).

---

## 6. External APIs & Integrations
- **Zero External AI/Cloud LLM APIs:** Confirmed across all subsystems. `backend/adapters/brain_adapter.py` is strictly an empty boundary (`EmptyBrainAdapter`). `JARVIS_Backend/ai_engine.py` is deterministic regex/keyword matching. `JARVIS-BRAIN` operates strictly offline.
- **CDN Runtime Dependencies (External Network):**
  - `frontend/index.html`, `web/index.html`, `JARVIS-BRAIN/dashboard/index.html` load **Tailwind CSS CDN** (`https://cdn.tailwindcss.com`) and **Google Fonts** (`https://fonts.googleapis.com`) at runtime, breaking full offline independence for styling/fonts.
- **Browser APIs:** Web Speech API (`SpeechRecognition`, `speechSynthesis`), Web Audio API (`AudioContext`, `AnalyserNode`, `getUserMedia`).
- **OS APIs:** Windows SAPI via `powershell` + `System.Speech.Synthesis.SpeechSynthesizer` (`backend/modules/voice_service.py`, `JARVIS_Backend/system_service.py`, `JARVIS_Desktop/voice/VoiceManager.kt`); Android `SpeechRecognizer` & `SensorManager`.

---

## 7. Existing Documentation, Testing & Build Infrastructure
- **Docs:** Root `README.md` (contains unresolved git merge conflicts!), `PROJECT_RULES.md`, `GSD-STYLE.md`, `model_capabilities.yaml`, and 9 `README.md` files inside `JARVIS-BRAIN/`.
- **Tests:**
  - `JARVIS-BRAIN/tests/test_brain.py`: 8 unit tests using `unittest` + temp dirs (passes cleanly).
  - `backend/tests/`: `test_foundation.py`, `run_tests.py`, `test_api_integration.py`, `test_phase7_system_monitor.py`, `test_phase8_execution_engine.py`, `test_phase10_integration.py` (mostly live-HTTP integration scripts targeting port `8000` with side effects).
  - `JARVIS_Backend/`: `test_backend.py`, `test_cross_device.py` (live-HTTP scripts targeting port `8000`).
  - `scripts/verify_phase3_*.ps1` .. `verify_phase10_*.ps1` and `scripts/validate-all.ps1` (GSD validation scripts).
- **Build & Tooling:** `.tools/` holds bundled `gradle-8.7-bin.zip` and portable git binaries (`scripts/install_*.ps1` bootstrap Node/JDK/Gradle). Production `dist/` bundles exist for both `frontend/` and `JARVIS-BRAIN/dashboard/`.
