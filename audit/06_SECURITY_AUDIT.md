# 06 — Cybersecurity Audit Report

> **Strict Redaction Notice:** No real secrets, tokens, or personal credentials are exposed verbatim in this report. Hardcoded development token literals present in source are referenced symbolically.

---

## Summary of Security Findings

| Severity | Count | Findings |
| :--- | :---: | :--- |
| **CRITICAL** | 3 | `SEC-01`, `SEC-02`, `SEC-03` |
| **HIGH** | 5 | `SEC-04`, `SEC-05`, `SEC-06`, `SEC-07`, `SEC-08` |
| **MEDIUM** | 5 | `SEC-09`, `SEC-10`, `SEC-11`, `SEC-12`, `SEC-13` |
| **LOW** | 2 | `SEC-14`, `SEC-15` |
| **INFORMATIONAL** | 2 | `SEC-16`, `SEC-17` |

---

## Detailed Findings

### SEC-01 — Arbitrary OS Command Injection in `backend/` Legacy Executor
- **Severity:** **CRITICAL**
- **Affected Component:** `backend/` Web-First Core (`CommandExecutor` + REST/WS routes)
- **Exact File Location:** `backend/modules/command_executor.py:42-44, 57-63, 81-83`; `backend/app.py:173-177, 322-327`
- **Evidence:** `CommandExecutor.execute_command()` contains a fallback (`else: target_cmd = command`) and URL interpolation (`target_cmd = f"start {url}"`), executing `subprocess.Popen(target_cmd, shell=True, ...)` directly from unauthenticated REST `POST /api/commands/execute` and WebSocket `/ws/events` (`EXECUTE_COMMAND`).
- **Potential Impact:** Complete Remote/Local Code Execution (RCE) under the backend service user privileges by any local process, malicious browser tab (via wildcard CORS / WebSocket CSWSH), or network caller if exposed.
- **Recommended Remediation:** Remove `CommandExecutor` and `/api/commands/execute` (and WS `EXECUTE_COMMAND`) completely; migrate remaining callers (`voiceManager.js`) to `ExecutionEngine` (`shell=False` allowlist).

### SEC-02 — Arbitrary OS Command Injection in `JARVIS_Backend/` (`launch_application`)
- **Severity:** **CRITICAL**
- **Affected Component:** `JARVIS_Backend/` Cross-Device Hub
- **Exact File Location:** `JARVIS_Backend/system_service.py:84-86, 97-104`; `JARVIS_Backend/ai_engine.py:39-42`; `JARVIS_Backend/app.py:113, 199-204, 389`
- **Evidence:** `JARVIS_Backend/app.py:390` binds `0.0.0.0:8000` (all network interfaces!). Both `POST /api/command` and `POST /api/chat` (`"open ..."` / `"run ..."`) forward strings into `launch_application()`, which falls back to `target_cmd = app_name` and runs `subprocess.Popen(target_cmd, shell=True)`.
- **Potential Impact:** Unauthenticated Remote Code Execution across the entire LAN when `JARVIS_Backend` is running directly via `python app.py` (`0.0.0.0:8000`).
- **Recommended Remediation:** Replace `launch_application` with `ExecutionEngine`'s `shell=False` strict allowlist, bind `127.0.0.1` unless explicitly configured behind TLS/auth, and prohibit AI intent routing from spawning arbitrary executables.

### SEC-03 — Authentication Bypass & Hardcoded Static Credential in `JARVIS_Backend/`
- **Severity:** **CRITICAL**
- **Affected Component:** `JARVIS_Backend/` Authentication Layer & Clients
- **Exact File Location:** `JARVIS_Backend/auth.py:9, 20-23`; `JARVIS_Backend/database.py:34`; `JARVIS_Backend/test_cross_device.py:7`; `JARVIS_Android/.../JarvisAndroidSyncClient.kt:23`; `JARVIS_Desktop/.../JarvisApiClient.kt:18`
- **Evidence:** `verify_token()` checks `if not token: return DEFAULT_SYSTEM_TOKEN` — omitting the `X-Jarvis-Token` / `Authorization` header **grants full authenticated access**. Additionally, a single static token literal is hardcoded across Python backend, SQLite seed data (`users` table), Android client, Desktop client, and test scripts.
- **Potential Impact:** Complete bypass of all protected routes (`/api/chat`, `/api/command`, `/api/memory`, `/api/devices`, `/api/sync`, `/api/settings`), plus universal credential compromise because the static token is committed to source control.
- **Recommended Remediation:** Reject missing tokens with HTTP `401 Unauthorized`; replace static hardcoded tokens with per-device cryptographically random tokens (`secrets.token_urlsafe`) stored hashed (SHA-256 / Argon2) in `users`/`devices` and configured via environment/secure keystore.

---

### SEC-04 — Client-Controlled Confirmation Bypass & Unrestricted `FILE_OP` Writes in `ExecutionEngine`
- **Severity:** **HIGH**
- **Affected Component:** `backend/` Phase 8 Local Execution Engine
- **Exact File Location:** `backend/app.py:46-50, 203-208, 332-337`; `backend/modules/execution_engine.py:525-538, 541-593`
- **Evidence:** `ActionExecutionRequest` accepts `confirmed: bool = False` directly from JSON request bodies and passes it straight to `execution_engine.execute_action(..., confirmed=req.confirmed)`. Sending `"confirmed": true` bypasses `_pending_confirmations` token issuance/validation entirely. Furthermore, `FILE_OP` (`CREATE`, `APPEND`, `MKDIR`, `DELETE`, `MOVE`) does not restrict `PERMITTED_FILE_EXTENSIONS`, allowing unconfirmed `APPEND` or new `CREATE` to modify or drop executable `.py`, `.ps1`, or `.bat` files inside `WORKSPACE_ROOT` (including `backend/app.py` itself!).
- **Potential Impact:** Arbitrary file deletion/modification within `WORKSPACE_ROOT`, `Documents`, `Downloads`, and `Desktop`, and local privilege/code persistence by overwriting Python backend or PowerShell scripts without confirmation.
- **Recommended Remediation:** Remove `confirmed` from external `ActionExecutionRequest` (only `confirm_action(token)` may pass `confirmed=True` internally); restrict `FILE_OP` to safe non-executable extensions and exclude code/database/git directories (`.git/`, `backend/`, `scripts/`, `*.db`) from write/delete/move operations.

### SEC-05 — Path Traversal & Arbitrary File Read/Write/Delete in `JARVIS-BRAIN` Services
- **Severity:** **HIGH**
- **Affected Component:** `JARVIS-BRAIN/` Dataset, Checkpoint, and Experiment Services
- **Exact File Location:** `JARVIS-BRAIN/backend/services/dataset_service.py:103, 178, 294`; `JARVIS-BRAIN/backend/services/tokenizer_service.py:56`; `JARVIS-BRAIN/training/checkpoint_manager.py:112, 146, 190`; `JARVIS-BRAIN/backend/services/experiment_service.py:64`
- **Evidence:** All four modules construct filesystem targets with direct `Path` `/` concatenation (`self.root_dir / category / filename`, `self.checkpoints_dir / checkpoint_name`, `self.exp_dir / run_id`) with **zero canonicalization (`resolve()`) or `is_relative_to()` boundary checks** (only `add_dataset_file` uses `os.path.basename(filename)`, while `category` itself is unchecked in `inspect_dataset`, `validate_dataset`, `delete_dataset_file`, and `train_tokenizer`).
- **Potential Impact:** An attacker reaching `JARVIS-BRAIN` port `8000` can read, validate-probe, or delete arbitrary files/directories anywhere on Windows (`category=../../backend&filename=.env`, `checkpoint_name=../../backend`, etc.).
- **Recommended Remediation:** Introduce a shared `_safe_resolve(base_dir, *parts)` validator verifying `resolved.is_relative_to(base_dir.resolve())` and strictly matching `category in CATEGORIES` before every filesystem operation.

### SEC-06 — Unsafe PyTorch Deserialization (`torch.load` Without `weights_only=True`)
- **Severity:** **HIGH**
- **Affected Component:** `JARVIS-BRAIN/` Model Loader
- **Exact File Location:** `JARVIS-BRAIN/model/model_loader.py:45`
- **Evidence:** `checkpoint = torch.load(path, map_location="cpu")` omits `weights_only=True` (unlike `checkpoint_manager.py:196,202`, which includes it).
- **Potential Impact:** Arbitrary Python code execution via malicious `pickle` payload if a user loads an untrusted `.pt` checkpoint through `load_checkpoint_weights()`.
- **Recommended Remediation:** Enforce `weights_only=True` in `model_loader.py:45` (or serialize config/metadata separately in JSON and weights in `safetensors`).

### SEC-07 — Complete Lack of Authentication & Wildcard CORS Across `backend/` and `JARVIS-BRAIN/`
- **Severity:** **HIGH**
- **Affected Component:** `backend/app.py`, `backend/.env`, `JARVIS-BRAIN/backend/main.py`
- **Exact File Location:** `backend/.env:11` (`"*"` in `CORS_ORIGINS`), `backend/app.py:33-39`, `JARVIS-BRAIN/backend/main.py:27-33` (`allow_origins=["*"]`)
- **Evidence:** Neither `backend/app.py` (including `/api/execution/run`, `/api/storage`, `/ws/events`) nor `JARVIS-BRAIN/backend/main.py` requires any authentication token, session cookie, or WebSocket `Origin` verification, while CORS allows `*` with `allow_credentials=True`.
- **Potential Impact:** Any malicious website visited in the user's browser can send cross-origin `fetch()` requests or open WebSockets to `ws://127.0.0.1:8000/ws/events` (Cross-Site WebSocket Hijacking) to read local files, inspect processes, or trigger applications/commands on the developer's machine.
- **Recommended Remediation:** Restrict `CORS_ORIGINS` strictly to `["http://127.0.0.1:5173", "http://localhost:5173"]`, validate WebSocket `Origin` headers, and require per-session localhost bearer/CSRF tokens for state-changing and execution endpoints.

### SEC-08 — PowerShell CLI Argument Quoting Vulnerability in TTS Services
- **Severity:** **HIGH** (Defense-in-Depth)
- **Affected Component:** `backend/modules/voice_service.py`, `JARVIS_Backend/system_service.py`, `JARVIS_Desktop/voice/VoiceManager.kt`
- **Exact File Location:** `backend/modules/voice_service.py:37-50`; `JARVIS_Backend/system_service.py:124-126`; `JARVIS_Desktop/.../VoiceManager.kt:20-23`
- **Evidence:** All three implementations construct a PowerShell `-Command` string dynamically (`$synth.Speak('{sanitized}')`), replacing `"` with `\"` and `'` with `''` before passing to `powershell -NoProfile -Command`. On Windows, `CreateProcess` + PowerShell `-Command` argument parsing evaluates backslash-escaped quotes inconsistently with single-quoted strings, and passing untrusted `text` via command-line arguments is fragile.
- **Potential Impact:** Potential argument parsing breakouts or DoS via unbounded concurrent PowerShell subprocess spawning (`/api/voice/speak` has no rate limit or lock).
- **Recommended Remediation:** Pass text via environment variable (`$env:JARVIS_TTS_TEXT`) or `stdin` (`-Command -`) with a bounded worker queue, or use native Python COM (`win32com` / `pyttsx3`) instead of spawning `powershell.exe`.

---

### SEC-09 — Cleartext HTTP Communication & Missing Android Cleartext Policy Control
- **Severity:** **MEDIUM**
- **Affected Component:** `JARVIS_Android/`, `JARVIS_Desktop/`, `JARVIS_Backend/`
- **Exact File Location:** `JARVIS_Android/.../JarvisAndroidSyncClient.kt:22`; `JARVIS_Android/.../AndroidManifest.xml:25-31`; `JARVIS_Desktop/.../JarvisApiClient.kt:17`
- **Evidence:** Clients communicate over unencrypted `http://10.0.2.2:8000` / `http://127.0.0.1:8000` carrying `X-Jarvis-Token` and chat/memory payloads. Additionally, `AndroidManifest.xml` does not declare a `network_security_config`, causing Android 9+ devices to reject `http://` LAN traffic by default.
- **Potential Impact:** Credential/data sniffing on LAN if deployed across Android and desktop over Wi-Fi; runtime failure on physical Android devices.
- **Recommended Remediation:** Enforce HTTPS/WSS with local CA or mTLS for LAN sync; only permit cleartext explicitly for `127.0.0.1` / `10.0.2.2` in `network_security_config.xml`.

### SEC-10 — `ExecutionEngine` `SYSTEM_CMD` Argument Validation Gaps (`echo` & `ping`)
- **Severity:** **MEDIUM**
- **Affected Component:** `backend/modules/execution_engine.py`
- **Exact File Location:** `backend/modules/execution_engine.py:118-124, 143-149, 705-714`
- **Evidence:** `echo` invokes `cmd.exe /c echo <args>`, where `cmd.exe` interprets `%ENV_VAR%` expansions (e.g., `%USERNAME%`, `%USERPROFILE%`, `%PATH%`), leaking environment variables despite `DANGEROUS_CHARACTERS` regex blocking `; & |`. `ping` allows arbitrary Windows `ping.exe` flags (`args_allowed: True`) without validating that args match an IPv4/IPv6/hostname pattern.
- **Potential Impact:** Environment variable enumeration and unintended `ping` flag execution.
- **Recommended Remediation:** Validate `ping` arguments strictly as IP/hostname (`^[a-zA-Z0-9.\-:]+$`), and implement `echo` purely in Python without spawning `cmd.exe`.

### SEC-11 — Unbounded Pending Confirmation Cache & Missing File Upload Size Limits
- **Severity:** **MEDIUM**
- **Affected Component:** `backend/modules/execution_engine.py`, `JARVIS-BRAIN/backend/api/router.py`
- **Exact File Location:** `backend/modules/execution_engine.py:189, 527`; `JARVIS-BRAIN/backend/api/router.py:72-76`
- **Evidence:** `_pending_confirmations` never prunes expired tokens unless redeemed, and `upload_dataset_file` reads the entire `UploadFile` into RAM (`await file.read()`) with no max size limit or extension check (`SUPPORTED_EXTENSIONS` is ignored on upload!).
- **Potential Impact:** Memory exhaustion / disk fill via large or arbitrary file uploads (`.exe`, `.dll`, etc.) into `JARVIS-BRAIN/datasets/`.
- **Recommended Remediation:** Stream uploads in chunks with size enforcement and strict `SUPPORTED_EXTENSIONS` allowlisting; purge expired confirmation tokens periodically.

### SEC-12 — Sensitive Information & Unsanitized User Input in Logs / Error Responses
- **Severity:** **MEDIUM**
- **Affected Component:** `backend/core/errors.py`, `backend/core/logger.py`, `backend/modules/local_storage.py`
- **Exact File Location:** `backend/core/errors.py:61-74`; `backend/app.py:136`; `JARVIS-BRAIN/backend/api/router.py:217`
- **Evidence:** `global_exception_handler` returns `str(exc)` and `request.url.path` directly to HTTP clients on `500` errors, while `/api/diagnostics` and `/api/system/logs` return up to 200 internal server log lines unauthenticated, including full Windows file paths and rejected directive strings (`backend/logs/jarvis.log` line 21 logs raw user directives).
- **Potential Impact:** Internal path disclosure and leakage of user commands/memory keys to any local/CORS caller.
- **Recommended Remediation:** Return generic opaque error messages on HTTP `500`, gate `/api/diagnostics` and `/api/system/logs` behind authentication, and redact sensitive fields in logs.

### SEC-13 — External CDN Scripts (`cdn.tailwindcss.com`) Without Subresource Integrity (SRI)
- **Severity:** **MEDIUM**
- **Affected Component:** `frontend/index.html`, `JARVIS-BRAIN/dashboard/index.html`, `web/index.html`
- **Exact File Location:** `frontend/index.html:7`, `JARVIS-BRAIN/dashboard/index.html:10`, `web/index.html:7`
- **Evidence:** All three HTML entry points load executable JavaScript from `https://cdn.tailwindcss.com` without `integrity="..."` attributes or CSP headers.
- **Potential Impact:** Supply-chain XSS risk if the third-party CDN is compromised or MitM'd, plus failure in air-gapped local usage.
- **Recommended Remediation:** Install `tailwindcss` as a local PostCSS build dependency in Vite and remove external script tags.

---

### SEC-14 — Unchecked `allowBackup="true"` in Android Manifest
- **Severity:** **LOW**
- **Affected Component:** `JARVIS_Android/`
- **Exact File Location:** `JARVIS_Android/app/src/main/AndroidManifest.xml:26`
- **Evidence:** `android:allowBackup="true"` permits ADB/cloud backup of `SharedPreferences` (`jarvis_offline_cache`) containing cached directives.
- **Potential Impact:** Offline command history extraction via physical ADB backup.
- **Recommended Remediation:** Set `android:allowBackup="false"` and encrypt sensitive preferences via `EncryptedSharedPreferences`.

### SEC-15 — Hardcoded Local DB Path & Committed Runtime Artifacts
- **Severity:** **LOW**
- **Affected Component:** `backend/.env`, `JARVIS_Backend/jarvis_memory.db`, `JARVIS-BRAIN/brain.db`
- **Exact File Location:** `backend/.env:7` (`STORAGE_DB_PATH=c:/Users/MSI PC/jarvis/backend/jarvis_storage.db`); `JARVIS_Backend/jarvis_memory.db`
- **Evidence:** Developer username (`MSI PC`) is hardcoded in `.env` and SQLite databases containing sample interactions/user tokens exist inside the working directory. (Verified via `git ls-files`: `*.db`, `*.env`, `*.log` are NOT tracked in git, which is good, though `JARVIS_Backend/jarvis_memory.db` sits unencrypted with plaintext `auth_token` in `users`).
- **Potential Impact:** Developer path leakage and portability breakage on other machines.
- **Recommended Remediation:** Use relative DB path defaults (`backend/jarvis_storage.db`) and avoid storing plaintext auth tokens in SQLite.

---

### SEC-16 — `CommandExecution` Enabled by Default in Configuration
- **Severity:** **INFORMATIONAL**
- **Exact File Location:** `backend/.env:10` (`ENABLE_SYSTEM_EXECUTION=true`), `backend/core/config.py:27`
- **Evidence:** System execution defaults to enabled even if `.env` omits it.

### SEC-17 — Prompt Injection Surface Scope
- **Severity:** **INFORMATIONAL**
- **Exact File Location:** `backend/adapters/brain_adapter.py`, `JARVIS_Backend/ai_engine.py:39`
- **Evidence:** Main `backend/` correctly isolates `EmptyBrainAdapter` from `ExecutionEngine` (zero prompt injection to tools currently). However, `JARVIS_Backend/ai_engine.py` passes raw user/chat messages into `launch_application` via regex match, establishing a dangerous pattern if an LLM replaces `ai_engine.py` without removing that direct execution hook.
