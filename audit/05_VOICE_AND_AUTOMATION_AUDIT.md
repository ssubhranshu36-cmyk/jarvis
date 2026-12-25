# 05 — Voice & Automation Audit

## Part A: Voice & Conversation Audit

### 1. Voice Implementation Inventory

| Client / Service | File Location | STT (Speech-to-Text) | TTS (Text-to-Speech) | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Web Frontend VoiceManager** | `frontend/src/services/voice/` | `WebSpeechRecognitionProvider` (`SpeechRecognition` / `webkitSpeechRecognition`) + `MockSpeechRecognitionProvider` fallback | `CompositeSpeechProvider`: Browser `window.speechSynthesis` with fallback to `BackendSapiSpeechProvider` | **PARTIALLY COMPLETE** (SAPI fallback broken) |
| **Web Audio Analyzer** | `frontend/src/services/voice/audioAnalyzer.js` | `AudioContext` + `AnalyserNode` (`getUserMedia`) + procedural sine-wave fallback | N/A | **COMPLETE** (with synthetic visualizer fallback) |
| **Web Backend VoiceService** | `backend/modules/voice_service.py` | None | Async daemon `threading.Thread` invoking `powershell -Command ... System.Speech.Synthesis.SpeechSynthesizer` | **PARTIALLY COMPLETE** |
| **Cross-Device Backend TTS** | `JARVIS_Backend/system_service.py:117-131` | None | Identical `powershell ... SpeechSynthesizer` spawned thread | **PARTIALLY COMPLETE** |
| **Desktop Client (`JARVIS_Desktop`)** | `JARVIS_Desktop/.../VoiceManager.kt`, `Main.kt:154-163` | **NOT IMPLEMENTED** (`toggleVoiceInput()` only flips `HudState.LISTENING`) | `ProcessBuilder("powershell", ... "SpeechSynthesizer")` | **PARTIALLY COMPLETE** |
| **Android Client (`JARVIS_Android`)** | `JARVIS_Android/.../MainActivity.kt:182-296` | Android `SpeechRecognizer` + `RecognizerIntent.ACTION_RECOGNIZE_SPEECH` | None (visual/UI status only) | **UNVERIFIED** (code looks solid) |
| **Windows Prototype (`JARVIS_Windows`)** | `JARVIS_Windows/main.py:579-590` | **SIMULATED ONLY** (`toggle_microphone` uses `QTimer.singleShot(3200)` -> `"DIAGNOSTIC SCAN"`) | None | **NOT IMPLEMENTED** |

### 2. Detailed Voice Findings

- **Wake-Word Detection:** **NOT IMPLEMENTED.** Although `frontend/src/App.jsx:35` displays `"Say 'JARVIS', click the 3D Arc Reactor, or dispatch a directive below."` and `JARVIS_Windows/main.py:29` repeats the same prompt, neither client runs continuous wake-word detection (e.g., Porcupine/Vosk/continuous keyword spotting). Listening begins only on explicit button click.
- **Continuous Listening & Interruption:** `WebSpeechRecognitionProvider` sets `continuous = options.continuous ?? false` (`speechRecognition.js:17`). `WebSpeechSynthesisProvider.speak()` cancels active browser speech (`window.speechSynthesis.cancel()`, line 38), supporting interruption in browser mode, **but** `BackendSapiSpeechProvider.stop()` (`speechSynthesis.js:126-128`) is an empty stub (`// SAPI queue cancel if supported`) and `backend/modules/voice_service.py` spawns untracked PowerShell subprocesses with no cancellation handle.
- **Broken Backend TTS Fallback (`speechSynthesis.js:116`):** `BackendSapiSpeechProvider.speak()` calls `api.speakVoice(text, rate, volume)`, whereas `frontend/src/services/api.js:62` exports `api.speak(text, rate, volume)`. When Web Speech errors or is unavailable, `api.speakVoice` throws `TypeError: api.speakVoice is not a function`.
- **Rate Scale Mismatch (`speechSynthesis.js:113` vs `voice_service.py:39`):** Even if `api.speak` were called, `BackendSapiSpeechProvider` passes `rate = Math.round(((options.rate || 1.0) - 1.0) * 10)` (producing `0` for `1.0x`), while `backend/modules/voice_service.py:39` expects WPM (`DEFAULT 175`) and computes `sapi_rate = int((used_rate - 150) / 25)` — turning `rate=0` into `sapi_rate = -5` (slowest possible speech!).
- **Microphone Permissions & Error Handling:** `speechRecognition.js:164-174` queries `navigator.permissions.query({ name: 'microphone' })` cleanly; `MainActivity.kt:68-79,183-191` properly uses `ActivityResultContracts.RequestPermission()`. However, in `frontend/src/App.jsx`, `VoiceInterfaceView.jsx` (which exposes mic permission alerts, voice selector, rate/pitch sliders, and live FFT waveform) is **orphaned and unreachable** from `StitchNavigationBar`.
- **Silent Fallback to Mock STT:** `SpeechRecognitionService` (`speechRecognition.js:146-148`) silently selects `MockSpeechRecognitionProvider` whenever `window.SpeechRecognition` is absent (e.g., Firefox, insecure non-localhost origins), emitting fake phrases like `"shields to 100 percent"` without notifying the user in `StitchCommandPanel` that mock input is active.

---

## Part B: Automation & Tool Execution Audit

### 1. Available Execution Frameworks

There are **three separate command/action execution paths** in the repository:

1. **Phase 8 Execution Engine (`backend/modules/execution_engine.py`)** — `/api/execution/run`, `/api/execution/confirm`, `/ws/events` (`EXECUTE_ACTION`, `CONFIRM_ACTION`):
   - **Allowlisted Actions:** `OPEN_APP` (12 Windows apps), `OPEN_URL` (`http`/`https` only via `webbrowser.open`), `LIST_DIR`, `READ_FILE` (confined to 4 roots, `.txt/.md/.json/.js/.jsx/.py/.html/...`, max 2 MB, sensitive filename regex blocklist), `FILE_OP` (`CREATE`, `APPEND`, `MKDIR`, `DELETE`, `MOVE`), `SYSTEM_CMD` (9 diagnostic commands via `subprocess.run(..., shell=False)`).
   - **Audit Trail:** Logs every action/rejection/confirmation to `execution_audit_log` in `jarvis_storage.db`.
2. **Legacy Command Executor (`backend/modules/command_executor.py`)** — `/api/commands/execute`, `/ws/events` (`EXECUTE_COMMAND`):
   - **UNSAFE FALLBACK:** Lines 60-63 set `target_cmd = command` when no keyword matches, and line 83 executes `subprocess.Popen(target_cmd, shell=True)`!
   - **VoiceManager Integration:** `frontend/src/services/voice/voiceManager.js:158-170` still calls `api.executeCommand('calculator'|'notepad', 'system_app')` as a fallback if `api.executeAction` fails.
3. **Cross-Device Backend Launcher (`JARVIS_Backend/system_service.py:69-115`)** — `/api/command`, `/api/chat` (via `ai_engine.py` regex):
   - **UNSAFE FALLBACK:** Lines 99-104 assign `target_cmd = app_name` and invoke `subprocess.Popen(target_cmd, shell=True)`. In `ai_engine.py:39-42`, any message matching `open|launch|start|run <text>` passes `<text>` directly to `launch_application`.

### 2. Execution Safety & Confirmation Flaws

- **Confirmation Mechanism Bypass (`backend/app.py:50,206` & `execution_engine.py:525`):** Destructive `FILE_OP` actions (`DELETE`, `MOVE`, `OVERWRITE`) generate a 60-second `confirmation_token` ONLY if `confirmed` is `False`. Because `ActionExecutionRequest` exposes `confirmed: bool = False` directly in the HTTP/WS request schema, any caller can pass `"confirmed": true` in `/api/execution/run` or WS `EXECUTE_ACTION` and execute `DELETE` or `MOVE` immediately **without ever requesting or redeeming a confirmation token**.
- **Broken `OVERWRITE` Branch (`execution_engine.py:541-634`):** When `CREATE` targets an existing file without `confirmed=True`, it creates a token storing `params={**params, "operation": "OVERWRITE"}`. Upon approval via `confirm_action()`, `perform_file_operation` checks `if op == "CREATE": ... elif op == "APPEND": ... elif op == "MKDIR": ... elif op == "DELETE": ... elif op == "MOVE": ... else: raise SecurityViolationError("Unsupported file operation 'OVERWRITE'")`. Thus legitimate confirmed overwrites always fail!
- **Unguarded `FILE_OP` Extensions & `APPEND`/`CREATE` Scope (`execution_engine.py:541-593`):** Unlike `READ_FILE`, `perform_file_operation` does **not** enforce `PERMITTED_FILE_EXTENSIONS`, nor does it treat `CREATE` (new `.py`/`.ps1`/`.bat` scripts) or `APPEND` (appending arbitrary code to existing `backend/app.py`, `scripts/*.ps1`, `.git/config`) as sensitive/destructive requiring confirmation.
- **No AI-to-Tool Autonomy Currently:** Because `EmptyBrainAdapter` returns static strings and is isolated from `ExecutionEngine`, AI-generated text does not directly execute `ExecutionEngine` actions today — **except** inside `JARVIS_Backend/ai_engine.py`, where user chat text matching `open/run ...` directly invokes `launch_application(..., shell=True)`!
- **Browser Automation:** No Playwright/Selenium/headless browser automation exists; only `webbrowser.open()` (desktop default browser) and Android `Intent.ACTION_VIEW`.
