# 09 — Code Quality & Performance Audit

## 1. Code Quality Assessment

### 1.1 Readability, Naming & Modularity
- **Strengths:** Clean file naming and clear single-purpose service modules in `backend/modules/`, `backend/core/`, `JARVIS-BRAIN/model/`, and `JARVIS_Desktop/`. Good use of Pydantic `BaseModel` schemas in `backend/app.py` and docstrings in core modules.
- **Weaknesses:**
  - **Extensive Dead/Orphaned Code:** 11 unreferenced `.jsx` files in `frontend/src/components/` plus `VoiceWaveformVisualizer.jsx` (~2,500+ lines of dead React code) and 7 unreachable Brain Studio view copies (`DatasetStudioView.jsx`..`ExperimentStudioView.jsx`) duplicating `JARVIS-BRAIN/dashboard/src/components/`.
  - **Backend Duplication:** Windows SAPI PowerShell TTS spawning logic is copy-pasted across **3 separate files** (`backend/modules/voice_service.py:41-53`, `JARVIS_Backend/system_service.py:124-126`, `JARVIS_Desktop/.../VoiceManager.kt:20-25`). SQLite boilerplate (`sqlite3.connect` + `row_factory`) is duplicated in `local_storage.py`, `JARVIS_Backend/database.py`, and `JARVIS-BRAIN/backend/database/db.py`.
  - **Import Path Hacks:** `JARVIS-BRAIN/backend/` relies on repeating `sys.path.insert(0, brain_root)` across `main.py`, `api/router.py`, `services/model_service.py`, and `services/tokenizer_service.py`.

### 1.2 Type Safety & Exception Handling
- **Python Type Hints:** Generally good in `backend/` and `JARVIS-BRAIN/`, absent in `JARVIS_Backend/database.py` return values and `JARVIS_Windows/main.py`.
- **JavaScript:** Plain JS/JSX with no TypeScript or JSDoc contract checking, directly causing the numerous UI-to-API field mismatches (`api.speakVoice`, `special_tokens.join`, `sample_lines`, `os.platform`, etc.).
- **Swallowed Exceptions:** Automated scan detected **9 silent exception-swallowing sites** (`JARVIS-BRAIN/backend/api/router.py:253`, `experiment_service.py:34,43`, `evaluator.py:43`, `checkpoint_manager.py:37,174`, `training_controller.py:203,229`, `backend/core/logger.py:26`), masking disk corruption, failed checkpoint loading, and failed WebSocket broadcasts.
- **Deprecated APIs:** **38 occurrences** of `datetime.utcnow()` (deprecated in Python 3.12+ / Python 3.14 warnings) across `backend/` and `JARVIS_Backend/`, plus deprecated Android `View.SYSTEM_UI_FLAG_*` (`MainActivity.kt:102-108`).

### 1.3 Logging & Diagnostics
- `backend/core/logger.py` sets up a rotating file handler (5 MB × 3 backups) + in-memory circular `deque(maxlen=200)` — clean design.
- **Bug:** `backend/modules/system_monitor.py:214, 253, 299` calls `logger.warn(...)` (deprecated alias for `logger.warning`).
- `JARVIS-BRAIN` and `JARVIS_Backend` lack structured file logging altogether (relying on `uvicorn` stdout and `print()`).

---

## 2. Performance & Resource Management Audit

### 2.1 Memory Exhaustion / CPU Bottlenecks
1. **CRITICAL OOM Risk in `JARVIS-BRAIN` (`model_config.yaml` + `model_service.py:41` + `router.py:235`):**
   - `model_config.yaml` defines 32 layers × 4096 hidden × 11008 intermediate = **5,934,518,272 parameters (~23.74 GB in FP32)**.
   - Calling `GET /api/model/verify_weights` (`instantiate_and_verify_random()`) or `POST /api/evaluation/generate` allocates all 5.93B weights in FP32 on CPU synchronously inside the FastAPI worker, causing out-of-memory crashes or severe swap thrashing on a 16 GB laptop!
   - Even `JarvisTransformer.forward()` (`architecture.py:168`) allocates a dense `O(seq_len^2)` float causal mask (`4096 × 4096` per forward pass) instead of `F.scaled_dot_product_attention(..., is_causal=True)`.
2. **Pure-Python BPE Training Complexity (`tokenizer_trainer.py:37-46, 98-113`):**
   - `_merge_vocab` recompiles a regex and iterates over every unique word in the corpus on **every single merge step** up to `target_vocab_size` (32,000 iterations). On real multi-MB corpora, `POST /api/tokenizer/train` will block the FastAPI event loop thread for minutes/hours.
3. **Subprocess Spawning Overhead (`voice_service.py:49`, `VoiceManager.kt:23`):**
   - Spawning `powershell.exe` + loading .NET `System.Speech` assembly on every TTS utterance incurs ~400–800 ms cold startup latency and ~40–60 MB transient RAM per speech event, with no mutex/queue preventing overlapping voices.

### 2.2 Telemetry & Network Overhead
- **Well-Optimized `SystemMonitor` (`backend/modules/system_monitor.py`):** Caches partitions (10s), network interfaces (5s), and top processes (3s) so 1 Hz `/ws/telemetry` frames stay lightweight. Minor issue: `get_telemetry_snapshot()` invokes `psutil.cpu_percent(percpu=True, interval=None)` and `psutil.pids()`, which are fast, though `/ws/telemetry` sends the full JSON snapshot (including `top_processes` and `partitions`) every 1 second to every connected client even when the user is on the `commands` or `settings` tab.
- **`JARVIS_Desktop` Polling (`Main.kt:59-79`):** Polls 3–5 HTTP endpoints (`/api/status`, `/api/sync`, `/api/devices`, plus `/api/history` & `/api/memory` on delta) sequentially every `2500 ms` instead of using a single WebSocket stream.
- **Unclosed `frontend/` Animations & Event Loops:**
  - `HolographicHud3D.jsx` runs both a Three.js `<Canvas>` (`@react-three/fiber` `useFrame`) **and** a 2D `<canvas>` `requestAnimationFrame` loop simultaneously when on the `hud` tab (unmounts cleanly when switching tabs).
  - `JARVIS_Windows/main.py` triggers `self.update()` every `16 ms` (`60 FPS`) continuously via `QTimer` even when minimized/inactive.
- **WebSocket Reconnect Leak Risk (`frontend/src/services/websocket.js:42-58`):** Notice `/ws/telemetry`'s `onclose` triggers `scheduleReconnect()`, which calls `connect()`, opening **both** a new `/ws/telemetry` socket AND a new `/ws/events` socket without closing an still-open `/ws/events` socket if only `/ws/telemetry` had dropped (and `/ws/events` has an empty `onclose = () => {}`). Similarly in `JARVIS-BRAIN/dashboard/src/App.jsx:88`, `setTimeout(connectWs, 3000)` is not cleared on unmount, risking reconnect attempts after component teardown.
