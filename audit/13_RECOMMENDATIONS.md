# 13 — Strategic & Tactical Recommendations

## 1. Architecture & Consolidation
- **Consolidate Backend Ownership & Ports Immediately:** Keep `backend/` as the primary JARVIS Core on port `8000`, move `JARVIS-BRAIN/backend` to port `8501` (aligning with `frontend/vite.config.js`'s `/brain-api` proxy), and either migrate `JARVIS_Backend`'s device-sync/history endpoints into `backend/` or bind it to `8010`.
- **De-duplicate Frontend Workspaces:** Decide whether `JARVIS-BRAIN` lives as a standalone dashboard (`JARVIS-BRAIN/dashboard/`) or embedded inside `frontend/` (`DatasetStudioView.jsx`..`ExperimentStudioView.jsx`), then remove the duplicate/orphaned files (including the 11 unused layout/view components in `frontend/src/components/`).
- **Retire `CommandExecutor` Permanently:** Delete `backend/modules/command_executor.py` and `/api/commands/execute`; route all application launches and commands exclusively through hardened `ExecutionEngine`.

## 2. Cybersecurity Hardening
- **Server-Side Confirmation Tokens Only:** Strip `confirmed: bool` from client-facing `/api/execution/run` payloads; allow `confirmed=True` exclusively inside `ExecutionEngine.confirm_action(token, approved=True)`.
- **Restrict `FILE_OP` Scope:** Apply `PERMITTED_FILE_EXTENSIONS` to `CREATE`/`APPEND` and exclude sensitive code/config/git/database directories (`backend/`, `scripts/`, `.git/`, `*.db`) from write/delete/move targets.
- **Fix `JARVIS_Backend` Authentication:** Return `401 Unauthorized` when no token is presented, remove hardcoded static tokens from source/DB, and move to hashed per-device tokens loaded from secure storage.
- **Tighten CORS & WebSocket Origins:** Replace `["*"]` with explicit local origin allowlists (`http://127.0.0.1:5173`, `http://localhost:5173`) and validate `Origin` headers on WebSocket upgrades.
- **Path Traversal & Safe `torch.load` in `JARVIS-BRAIN`:** Add canonical `resolve().is_relative_to(...)` guards in `dataset_service.py`, `checkpoint_manager.py`, `tokenizer_service.py`, and `experiment_service.py`, and add `weights_only=True` in `model/model_loader.py:45`.

## 3. AI, ML & `JARVIS-BRAIN` Fixes
- **Connect Real Training & Evaluation:** Wire `TrainingController` to spawn a background training worker driving `JarvisTrainer` on user-selected `datasets/` files, and replace the hardcoded `loss = 2.45` in `router.py:211` with genuine `ModelEvaluator` forward passes.
- **Laptop-Safe Model Presets:** Change default `configs/model_config.yaml` (or add presets: `Nano 15M`, `Small 125M`, `7B Reference`) so laptop CPU weight verification and generation do not allocate 23.7 GB RAM. Use PyTorch `F.scaled_dot_product_attention(..., is_causal=True)` to eliminate $O(L^2)$ mask memory overhead.
- **Prepare `BrainAdapterInterface` Properly:** Add `timeout_seconds`, `max_retries`, auth configuration, and SSE/WS streaming route (`/api/brain/stream`) when transitioning from scaffold to live brain.

## 4. Voice & Cross-Device Reliability
- **Fix Web TTS Fallback:** Change `api.speakVoice(...)` to `api.speak(...)` in `speechSynthesis.js:116` and normalize rate units (`1.0x` ↔ `175 WPM`) between frontend and backend.
- **Clarify Mock vs Real Voice States:** Display an explicit badge in `StitchCommandPanel` whenever `MockSpeechRecognitionProvider` is active, and remove `"Say 'JARVIS'"` copy until real wake-word detection is added.
- **Harden Android & Desktop Clients:** Add `network_security_config.xml` (or HTTPS) for `JARVIS_Android`, implement real STT or disable mic button cleanly in `JARVIS_Desktop`, and clearly label `JARVIS_Windows/main.py` as a UI-only mockup or retire it in favor of `JARVIS_Desktop`.

## 5. Database, UI/UX, Testing & Documentation
- **SQLite Hygiene:** Enable `PRAGMA journal_mode=WAL` and `PRAGMA foreign_keys=ON`, wrap DB calls in `contextlib.closing` / `finally`, wire `brain.db` to `JARVIS-BRAIN` services (or remove dead DB schema), and persist `SettingsView` into `local_storage` (`system_settings` table).
- **Automated Testing:** Add `FastAPI TestClient` + isolated temp DB tests for `backend/` and `JARVIS_Backend/`, API endpoint tests for `JARVIS-BRAIN/tests/`, and `Vitest` + React Testing Library smoke tests for `frontend/` and `JARVIS-BRAIN/dashboard/`.
- **Clean Documentation & Portability:** Resolve `README.md` merge conflicts immediately, add `backend/requirements.txt` & `JARVIS_Backend/requirements.txt`, bundle Tailwind locally instead of CDN scripts, and parameterize hardcoded `C:\JARVIS\.venv` paths in `scripts/`.
