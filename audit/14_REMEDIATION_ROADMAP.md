# 14 — Prioritised Remediation Roadmap

> **Note:** All tasks below are strictly planning specifications. **Zero implementation changes were made during this audit.**

---

## PHASE 1 — Critical Security & Stability Issues

### P1-01: Remove Legacy `CommandExecutor` (`shell=True` RCE)
- **Priority:** CRITICAL
- **Affected Files:** `backend/modules/command_executor.py`, `backend/app.py`, `frontend/src/services/voice/voiceManager.js`, `frontend/src/services/api.js`
- **Dependencies:** None
- **Expected Outcome:** Eliminates arbitrary OS command injection via `/api/commands/execute`, WS `EXECUTE_COMMAND`, and voice command fallback.
- **Complexity:** Low
- **Acceptance Criteria:** `command_executor.py` deleted/disabled; `/api/commands/execute` removed or delegates strictly to `ExecutionEngine`; `voiceManager.js` uses `api.executeAction` only; `rg "shell=True" backend/` returns 0 matches.

### P1-02: Enforce Token Auth & Eliminate `shell=True` RCE in `JARVIS_Backend`
- **Priority:** CRITICAL
- **Affected Files:** `JARVIS_Backend/auth.py`, `JARVIS_Backend/database.py`, `JARVIS_Backend/system_service.py`, `JARVIS_Backend/ai_engine.py`, `JARVIS_Backend/app.py`, `JARVIS_Android/.../JarvisAndroidSyncClient.kt`, `JARVIS_Desktop/.../JarvisApiClient.kt`
- **Dependencies:** None
- **Expected Outcome:** Unauthenticated requests return HTTP `401`; hardcoded token removed; `launch_application` uses `shell=False` allowlist; server binds `127.0.0.1` by default.
- **Complexity:** Medium
- **Acceptance Criteria:** Calling `/api/chat` or `/api/command` without `X-Jarvis-Token` returns `401`; passing `calc.exe & whoami` is rejected; zero hardcoded static tokens in source.

### P1-03: Lock Down `ExecutionEngine` Confirmation & `FILE_OP` Boundaries
- **Priority:** HIGH
- **Affected Files:** `backend/app.py`, `backend/modules/execution_engine.py`
- **Dependencies:** P1-01
- **Expected Outcome:** Clients cannot bypass two-step confirmation by sending `"confirmed": true`; `OVERWRITE` works after confirmation; `FILE_OP` cannot mutate code/scripts/DBs.
- **Complexity:** Medium
- **Acceptance Criteria:** `POST /api/execution/run` with `"confirmed": true` and `DELETE` still returns `CONFIRMATION_REQUIRED`; confirmed `OVERWRITE` succeeds; `CREATE`/`APPEND` targeting `backend/app.py` or `.ps1` raises `SecurityViolationError`.

### P1-04: Patch `JARVIS-BRAIN` Path Traversal, Unsafe `torch.load`, & CORS/Origin Hardening
- **Priority:** HIGH
- **Affected Files:** `JARVIS-BRAIN/backend/services/dataset_service.py`, `tokenizer_service.py`, `experiment_service.py`, `training/checkpoint_manager.py`, `model/model_loader.py`, `backend/.env`, `backend/app.py`, `JARVIS-BRAIN/backend/main.py`
- **Dependencies:** None
- **Expected Outcome:** Path traversal (`../`) blocked across all `JARVIS-BRAIN` APIs; `weights_only=True` enforced; CORS locked to localhost frontend origins; local auth token added for sensitive routes.
- **Complexity:** Medium
- **Acceptance Criteria:** Traversal inputs (`category=../../backend`) return HTTP `400/403`; `grep "torch.load"` includes `weights_only=True`; wildcard `"*"` removed from CORS.

---

## PHASE 2 — Broken Functionality & Integration Problems

### P2-01: Fix `JARVIS-BRAIN` Dashboard Runtime Crash & Payload Mismatches
- **Priority:** HIGH
- **Affected Files:** `JARVIS-BRAIN/dashboard/src/components/TokenizerStudio.jsx`, `DatasetManager.jsx`, `ModelStudio.jsx`, `ExperimentManager.jsx`, `Overview.jsx`, `JARVIS-BRAIN/backend/api/router.py`, `JARVIS-BRAIN/dashboard/src/App.jsx`
- **Dependencies:** None
- **Expected Outcome:** All 8 `JARVIS-BRAIN` dashboard tabs render and communicate accurately without runtime crashes, wrapped in a React `ErrorBoundary`.
- **Complexity:** Medium
- **Acceptance Criteria:** Opening `TokenizerStudio` renders `special_tokens` dict without throwing; `DatasetManager` displays file sizes and inspected sample rows; `ModelStudio` renders green verification banner when `verification.verified_random === true`.

### P2-02: Fix Main Frontend Broken Wiring (`speechSynthesis.js`, `DashboardView.jsx`, `CommandConsoleView.jsx`)
- **Priority:** HIGH
- **Affected Files:** `frontend/src/services/voice/speechSynthesis.js`, `frontend/src/components/views/DashboardView.jsx`, `frontend/src/components/CommandConsoleView.jsx`, `backend/modules/voice_service.py`
- **Dependencies:** P1-01
- **Expected Outcome:** Backend SAPI fallback invokes `api.speak` with aligned rate units; Dashboard displays genuine OS platform, uptime, and voice status; Filesystem `LEVEL UP ↑` navigates parent directory cleanly within permitted roots.
- **Complexity:** Low
- **Acceptance Criteria:** SAPI fallback triggers `/api/voice/speak` cleanly without `TypeError`; Dashboard shows real uptime > 0s; clicking `LEVEL UP ↑` from `backend/` returns to workspace root without error.

### P2-03: Implement Real Settings Persistence (`SettingsView.jsx` -> `local_storage.py`)
- **Priority:** MEDIUM
- **Affected Files:** `frontend/src/components/views/SettingsView.jsx`, `backend/modules/local_storage.py`, `backend/app.py`, `frontend/src/App.jsx`
- **Dependencies:** None
- **Expected Outcome:** Settings persist in SQLite `system_settings` (or `kv_store`) and drive live theme (`nightMode`), HUD speed, voice config, and overlay states across reloads.
- **Complexity:** Medium
- **Acceptance Criteria:** Changing settings and refreshing browser retains values from `/api/settings` (or `/api/storage`) and updates HUD/VoiceManager behavior.

### P2-04: Expose or Prune Unreachable Brain Views & Resolve Port `8000` Collision
- **Priority:** HIGH
- **Affected Files:** `JARVIS-BRAIN/backend/main.py`, `JARVIS-BRAIN/scripts/start_backend.ps1`, `frontend/vite.config.js`, `frontend/src/components/StitchNavigationBar.jsx`, `frontend/src/App.jsx`, `scripts/start_web_architecture.ps1`, `scripts/start_jarvis_full.ps1`
- **Dependencies:** None
- **Expected Outcome:** Each backend has a unique deterministic port (`backend/` on `8000`, `JARVIS-BRAIN` on `8501`, `JARVIS_Backend` merged or on `8010`), and launcher scripts verify health endpoints rather than raw TCP port open.
- **Complexity:** Medium
- **Acceptance Criteria:** Web HUD and `JARVIS-BRAIN` run concurrently with zero port collision; `/api/health` and `/brain-api/overview` both return `200 OK` via Vite proxy.

---

## PHASE 3 — Architectural Improvements

### P3-01: Prune Orphaned Frontend Components & Unify Layout State
- **Priority:** MEDIUM
- **Affected Files:** `frontend/src/components/` (11 unreferenced files + `VoiceWaveformVisualizer.jsx`), `frontend/src/App.jsx`, `frontend/src/services/websocket.js`
- **Dependencies:** P2-04
- **Expected Outcome:** Clean component tree with zero dead layouts; `VoiceInterfaceView` integrated into navigation or HUD drawer; `/ws/events` reconnect and unmount cleanup fixed.
- **Complexity:** Medium
- **Acceptance Criteria:** All remaining files in `frontend/src/components/` are reachable from `App.jsx`; no orphaned duplicate HUD/nav components remain.

### P3-02: Wire `JARVIS-BRAIN` SQLite (`brain.db`) & Refactor Package Imports
- **Priority:** MEDIUM
- **Affected Files:** `JARVIS-BRAIN/backend/database/db.py`, `experiment_service.py`, `training/checkpoint_manager.py`, `evaluation/evaluator.py`, `JARVIS-BRAIN/backend/main.py`, `api/router.py`
- **Dependencies:** P1-04
- **Expected Outcome:** `brain.db` actively persists experiments, runs, checkpoints, and evaluations; `sys.path.insert` hacks replaced by clean package execution (`python -m ...`).
- **Complexity:** Medium
- **Acceptance Criteria:** Starting runs/evaluations populates `brain.db` tables; running tests and uvicorn works without `sys.path` mutations inside service modules.

### P3-03: Harden SQLite Connection Management, WAL Mode, & Schema Versioning
- **Priority:** MEDIUM
- **Affected Files:** `backend/modules/local_storage.py`, `JARVIS_Backend/database.py`, `JARVIS-BRAIN/backend/database/db.py`
- **Dependencies:** None
- **Expected Outcome:** Context-managed connections (`closing()`), `PRAGMA journal_mode=WAL`, `PRAGMA foreign_keys=ON`, and `schema_version` table preventing lock errors and connection leaks.
- **Complexity:** Medium
- **Acceptance Criteria:** Concurrent REST/WS database tests complete without `database is locked` errors; foreign keys enforced.

---

## PHASE 4 — AI, Voice & Automation Improvements

### P4-01: Implement Genuine PyTorch Training Loop & Real Evaluation Metrics in `JARVIS-BRAIN`
- **Priority:** HIGH
- **Affected Files:** `JARVIS-BRAIN/training/trainer.py`, `training_controller.py`, `evaluation/evaluator.py`, `backend/api/router.py`, `JARVIS-BRAIN/configs/model_config.yaml`, `JARVIS-BRAIN/dashboard/src/components/TrainingStudio.jsx`
- **Dependencies:** P2-01, P3-02
- **Expected Outcome:** Manual "Start Training" launches an interruptible PyTorch thread iterating over real tokenized `datasets/` batches, streaming genuine loss/LR over `/ws/training`, and saving checkpoints; `/api/evaluation/run` computes actual cross-entropy/perplexity without hardcoded numbers; laptop-safe small preset config added.
- **Complexity:** High
- **Acceptance Criteria:** Training on a sample `.txt` corpus updates real decreasing loss curve and saves valid `.pt` checkpoints; `/api/evaluation/run` computes model-derived loss & perplexity; `verify_weights` runs under 500 MB RAM on laptop preset.

### P4-02: Enhance `BrainAdapterInterface` Contract for Future Cognitive Integration
- **Priority:** LOW
- **Affected Files:** `backend/adapters/brain_adapter.py`, `backend/core/config.py`, `backend/app.py`
- **Dependencies:** None
- **Expected Outcome:** Adds timeout, retry, streaming endpoint (`/api/brain/stream`), and provider config schema while keeping adapter disconnected by default.
- **Complexity:** Low
- **Acceptance Criteria:** Contract documented and verified by unit tests with simulated timeout/unreachable adapter handling.

### P4-03: Fix Voice UX Transparency & Cross-Client STT Parity
- **Priority:** MEDIUM
- **Affected Files:** `frontend/src/components/StitchCommandPanel.jsx`, `frontend/src/services/voice/speechRecognition.js`, `JARVIS_Desktop/.../Main.kt`, `JARVIS_Android/.../AndroidManifest.xml`
- **Dependencies:** P2-02
- **Expected Outcome:** Remove misleading `"Say 'JARVIS'"` wake-word prompt until real wake-word exists; surface explicit `"MOCK STT"` badge when WebSpeech is unavailable; configure Android local network security config.
- **Complexity:** Medium
- **Acceptance Criteria:** Unsupported browsers clearly indicate Mock STT mode; Android manifest includes explicit `network_security_config`.

---

## PHASE 5 — UI/UX & Performance Improvements

### P5-01: Bundle Tailwind CSS Locally & Replace External CDN Scripts
- **Priority:** MEDIUM
- **Affected Files:** `frontend/index.html`, `frontend/package.json`, `JARVIS-BRAIN/dashboard/index.html`, `JARVIS-BRAIN/dashboard/package.json`
- **Dependencies:** None
- **Expected Outcome:** Eliminates external `cdn.tailwindcss.com` dependency, enabling 100% offline local operation and eliminating MitM script risk.
- **Complexity:** Low
- **Acceptance Criteria:** Production Vite build renders full styling with network disabled (`offline` mode in DevTools).

### P5-02: Optimize `JARVIS-BRAIN` BPE Training & Transformer Attention Memory
- **Priority:** MEDIUM
- **Affected Files:** `JARVIS-BRAIN/tokenizer/tokenizer_trainer.py`, `JARVIS-BRAIN/model/architecture.py`
- **Dependencies:** P4-01
- **Expected Outcome:** Vectorized/indexed BPE merge updates and `F.scaled_dot_product_attention(..., is_causal=True)` reduce training overhead and peak memory; BPE training runs in background thread instead of blocking HTTP event loop.
- **Complexity:** Medium
- **Acceptance Criteria:** BPE trainer completes without blocking `/health`; transformer forward pass omits explicit `O(L^2)` tensor allocation.

### P5-03: Accessibility & Responsive Polish for Holographic HUD
- **Priority:** LOW
- **Affected Files:** `frontend/src/components/hologram/HolographicHud3D.jsx`, `StitchCommandPanel.jsx`, `StitchNavigationBar.jsx`
- **Dependencies:** P3-01
- **Expected Outcome:** Keyboard navigation, ARIA labels/live regions, and consistent `nightMode` propagation across all HUD layers.
- **Complexity:** Low
- **Acceptance Criteria:** Interactive HUD elements operable via Tab/Enter/Space; Night Mode recolors background, telemetry corners, and cards consistently.

---

## PHASE 6 — Testing, Documentation & Production Readiness

### P6-01: Isolate Backend Test Suites & Add Frontend/API Automated Tests
- **Priority:** HIGH
- **Affected Files:** `backend/tests/*`, `JARVIS-BRAIN/tests/*`, `frontend/package.json`, `backend/requirements.txt`, `JARVIS_Backend/requirements.txt`
- **Dependencies:** P1-01..P1-04, P2-01..P2-04
- **Expected Outcome:** Deterministic isolated test suite (`TestClient` + temp SQLite DBs + mocked subprocesses) for `backend/`, `JARVIS-BRAIN/`, and `JARVIS_Backend/`; Vitest smoke tests for `frontend/` and `JARVIS-BRAIN/dashboard/`; complete `requirements.txt` files.
- **Complexity:** Medium
- **Acceptance Criteria:** `pytest`/`unittest` passes 100% offline without modifying repo DBs or launching `calc.exe`; `vitest run` passes UI render & contract tests.

### P6-02: Resolve `README.md` Merge Conflicts & Rewrite Accurate Documentation
- **Priority:** MEDIUM
- **Affected Files:** `README.md`, `JARVIS-BRAIN/README.md`, `docs/ARCHITECTURE.md`, `docs/SECURITY.md`, `docs/BRAIN_INTEGRATION_CONTRACT.md`, `scripts/*.ps1`
- **Dependencies:** P2-04, P6-01
- **Expected Outcome:** Clean merge-conflict-free root `README.md` accurately mapping all subsystems, portable PowerShell scripts without hardcoded user paths, and complete API/Brain contract documentation.
- **Complexity:** Low
- **Acceptance Criteria:** Zero `<<<<<<<` / `>>>>>>>` conflict markers in repo; scripts work via `$PSScriptRoot` / `venv` lookup on clean Windows checkouts.
