# 02 — Architecture Audit

## 1. Overall System Architecture Overview

The repository contains **two major architectural tracks plus a standalone ML studio and prototype**, lacking a single unified orchestrator:

```text
+---------------------------+       HTTP / WS (:8000)       +----------------------------------+
|  frontend/ (Port 5173)    | <---------------------------> |  backend/app.py (Port 8000)      |
|  React + Three.js HUD     |                               |  SystemMonitor, ExecutionEngine, |
|  (Vite proxy: /api, /ws)  |  /brain-api -> :8501 (BROKEN) |  CommandExecutor, Voice, SQLite  |
+---------------------------+               |               +----------------------------------+
                                            v (Port 8501 unused; actual backend runs on :8000!)
+---------------------------+       HTTP / WS (:8000)       +----------------------------------+
| JARVIS-BRAIN/dashboard/   | <---------------------------> | JARVIS-BRAIN/backend/main.py     |
| React ML Studio (:5173)   |                               | Datasets, BPE, PyTorch Model,    |
+---------------------------+                               | TrainingController, Eval, Ckpts  |
                                                            +----------------------------------+

+---------------------------+       HTTP (:8000)            +----------------------------------+
| JARVIS_Android/ (Kotlin)  | ----------------------------> | JARVIS_Backend/app.py (:8000)    |
| JARVIS_Desktop/ (Compose) | ----------------------------> | Token Auth, SSE Chat, ai_engine, |
+---------------------------+                               | Devices, Sync, Memory, Settings  |
                                                            +----------------------------------+

+---------------------------+
| JARVIS_Windows/main.py    | (Standalone PySide6 GUI; NO backend or OS integration)
+---------------------------+
```

---

## 2. Component Relationships & Module Boundaries

### 2.1 Web-First Track (`frontend/` + `backend/`)
- **Good Boundaries Inside `backend/`:** `backend/core/` (`config`, `errors`, `logger`), `backend/modules/` (`system_monitor`, `execution_engine`, `command_executor`, `voice_service`, `local_storage`), and `backend/adapters/brain_adapter.py` cleanly separate configuration, logging, centralized error envelopes, and services.
- **Boundary Violations & Duplication:**
  - `backend/app.py` mounts **both** `command_executor` (Phase 2 legacy arbitrary process launcher) and `execution_engine` (Phase 8 zero-trust allowlisted executor). Frontend `VoiceManager` (`frontend/src/services/voice/voiceManager.js:158-170`) still invokes `api.executeCommand(...)` on fallback!
  - `backend/core/errors.py` registers centralized exception handlers for `JarvisBaseException`, returning HTTP `400` even for `KEY_NOT_FOUND` (should be `404`), `ACCESS_DENIED_PATH` (should be `403`), and `SECURITY_VIOLATION` (should be `403`). Meanwhile, `ExecutionEngine.execute_action` catches `ConfirmationRequiredError` and returns HTTP `200` with `{"success": false, "status": "CONFIRMATION_REQUIRED"}`, mixing error-handling conventions.

### 2.2 `JARVIS-BRAIN/` Track
- **Internal Structure:** Clean layering between `model/`, `tokenizer/`, `training/`, `evaluation/`, `backend/services/`, and `backend/api/router.py`.
- **Broken Boundary Integration:**
  - `backend/database/db.py` creates `brain.db` tables (`experiments`, `training_runs`, `checkpoints`, `evaluations`), yet `experiment_service.py`, `checkpoint_manager.py`, `training_controller.py`, and `evaluator.py` read/write JSON/files directly on disk and never query `db_manager`.
  - `training/trainer.py` (`JarvisTrainer`) is completely disconnected from `training_controller.py` and `backend/api/router.py`.
  - `frontend/` (main JARVIS web app) embeds 7 copies of `JARVIS-BRAIN` views (`DatasetStudioView.jsx` .. `ExperimentStudioView.jsx`) inside `frontend/src/App.jsx:257-263`, routed via `/brain-api` -> `http://127.0.0.1:8501` (`frontend/vite.config.js:14-18`), while `JARVIS-BRAIN/backend/main.py:61` binds port `8000` and `JARVIS-BRAIN` dashboard runs independently on port `5173`!

### 2.3 Cross-Device Track (`JARVIS_Backend/` + `JARVIS_Android/` + `JARVIS_Desktop/`)
- **Tight Coupling & Port Conflict:** Both `JARVIS_Backend/app.py` and `backend/app.py` and `JARVIS-BRAIN/backend/main.py` default to **Port `8000`**. Running one prevents the others from binding.
- **Flat Module Imports in `JARVIS_Backend/`:** Uses bare top-level imports (`from database import ...`, `from auth import ...`), requiring `WorkingDirectory` to be `JARVIS_Backend/` (incompatible with package-rooted `uvicorn JARVIS_Backend.app:app`).

---

## 3. Data Flow & Event Handling

1. **Web Telemetry Flow (Working):** `SystemMonitor` (`psutil`) -> `/ws/telemetry` (`1 Hz` loop in `backend/app.py:293-299`) -> `wsService` (`frontend/src/services/websocket.js`) -> `App.jsx` state -> `StitchTelemetryCorners`, `DashboardView`, `SystemMonitorView`.
2. **Web Voice-to-Action Flow (Partially Broken):** `StitchCommandPanel` -> `voiceManager.handleFinalDirective()` -> `api.executeAction({ directive })` -> (on error) fallback `api.executeCommand('calculator'|'notepad')` -> (otherwise) `api.sendBrainDirective()` -> `[PLACEHOLDER TEST RESPONSE]` -> `speechSynthesisService.speak()` -> (on error) `BackendSapiSpeechProvider` calls nonexistent `api.speakVoice()` (throws `TypeError`).
3. **WebSocket Event Bus (`/ws/events`):** `frontend/src/services/websocket.js` connects to `/ws/events`, **but `wsService.sendEvent()` is never called anywhere in `frontend/src/`**, and `/ws/events` on the backend only responds to client-initiated messages — backend `VoiceService` never pushes unsolicited `VOICE_STATUS` frames over `/ws/events`! (`App.jsx:66-74` listens for `VOICE_STATUS` on `/ws/events`, which can only arrive if a client explicitly sends `{"action": "SPEAK"}` over WS).
4. **Desktop/Android Cross-Device Flow:** `JARVIS_Desktop` polls `JARVIS_Backend` every `2500ms` (`/api/status`, `/api/sync`, `/api/devices`). `JARVIS_Android` registers on `onCreate` and syncs on `onResume`, falling back to `SharedPreferences` offline queue when unreachable.

---

## 4. Circular Dependencies & Design Inconsistencies

- **No Python circular imports detected** across `backend/` or `JARVIS-BRAIN/`, aided by singleton pattern exports (`system_monitor = SystemMonitor()`, etc.), though `sys.path.insert(0, brain_root)` hacks appear repeatedly in 4+ `JARVIS-BRAIN/backend/` files due to mixed relative/absolute imports.
- **State Inconsistency in `frontend/App.jsx`:** Both `handleCoreClick()` (manual cycling of `IDLE -> LISTENING -> ... -> DISCONNECTED`) and `voiceManager` mutate `hudState`, while `wsService` overwrites `DISCONNECTED -> IDLE` on the next `1 Hz` telemetry tick (`App.jsx:62`).
- **Two Unreconciled UI Layouts in `frontend/`:** An older/alternate 3-column sidebar layout (`JarvisLeftSidebar.jsx`, `JarvisRightTelemetryPanels.jsx`, `JarvisVoiceCommandBar.jsx`) sits unused alongside the active Stitch top-bar layout (`StitchNavigationBar.jsx`, `StitchCommandPanel.jsx`).

---

## 5. Recommended Target Architecture (Do Not Implement Yet)

1. **Assign Explicit Non-Conflicting Ports:**
   - `backend/` (JARVIS Web & Execution Core): `127.0.0.1:8000`
   - `JARVIS-BRAIN/backend/` (ML Training Workstation): `127.0.0.1:8501` (matching `frontend/vite.config.js`'s `/brain-api` proxy!)
   - `JARVIS_Backend/` (Cross-Device Hub): Either merge its device/sync/history endpoints into `backend/` or isolate on `:8010`.
   - `frontend/` (Main JARVIS HUD): `:5173`; `JARVIS-BRAIN/dashboard/`: `:5174` (or keep unified under `frontend/`).
2. **Single Execution Gateway:** Delete `CommandExecutor`; route all desktop/voice/UI/API action requests strictly through hardened `ExecutionEngine`.
3. **Unify Storage & Schema Contracts:** Expose OpenAPI-typed schemas and ensure `backend/modules/local_storage.py` persists `SettingsView` preferences, while `JARVIS-BRAIN` connects `db.py` (`brain.db`) and `JarvisTrainer` to the REST/WS layer.
4. **Decompose `App.jsx` State:** Move `hudState`, telemetry, and settings into dedicated React Context/hooks instead of prop-drilling and competing mutations.
