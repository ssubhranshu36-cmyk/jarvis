# 08 — UI/UX Audit

## 1. Visual Surfaces Audited
1. **Main JARVIS Web Interface (`frontend/`)** — Primary 3D Holographic HUD + 7 workspace tabs + 7 unreachable Brain Studio views.
2. **JARVIS-BRAIN Research Dashboard (`JARVIS-BRAIN/dashboard/`)** — 8-tab ML development UI.
3. **Desktop & Mobile Clients (`JARVIS_Desktop/`, `JARVIS_Android/`, `JARVIS_Windows/`, `web/index.html`)**.

---

## 2. Main Web UI (`frontend/`) Audit

### 2.1 Visual Consistency & Design Quality
- **Strong Aesthetic Coherence:** The primary HUD (`HolographicHud3D.jsx`, `StitchBackground.jsx`, `StitchTelemetryCorners.jsx`, `StitchCommandPanel.jsx`) maintains a crisp Iron Man holographic aesthetic (`#01060b` backdrop, cyan `#00f3ff` glow, Orbitron + Share Tech Mono typography) faithfully matching `web/index.html`.
- **Design Fragmentation (11+ Orphaned Files):** A prior layout overhaul left `JarvisLeftSidebar.jsx`, `JarvisRightTelemetryPanels.jsx`, `JarvisVoiceCommandBar.jsx`, `VoiceInterfaceView.jsx`, `VoiceWaveformVisualizer.jsx`, `BrainBoundaryView.jsx`, `DiagnosticsView.jsx`, `NavigationBar.jsx`, `StorageView.jsx`, `StitchCenterHud.jsx`, `StitchHudModal.jsx`, and `HolographicHudCanvas.jsx` completely unreferenced in `App.jsx`.

### 2.2 Navigation & Unreachable Features
- **7 Unreachable Views in `App.jsx:257-263`:** `DatasetStudioView`, `TokenizerStudioView`, `ModelStudioView`, `TrainingStudioView`, `EvaluationStudioView`, `CheckpointStudioView`, and `ExperimentStudioView` are mounted in `App.jsx`, **yet `StitchNavigationBar.jsx` only provides 8 tabs (`hud`, `dashboard`, `brain`, `memory`, `knowledge`, `system`, `commands`, `settings`)**. No button or link navigates to those 7 ML studio tabs!
- **Orphaned Voice Controls:** `VoiceInterfaceView.jsx` (the dedicated voice settings, voice accent selector, mic permission banner, and 64-bar FFT spectrum UI) is completely unreachable from navigation.

### 2.3 Broken Controls & Misleading Feedback
- **`SettingsView.jsx:64-67` (Placeholder Trap):** All 9 settings sections (Appearance tweaks like scanlines/blur/grid, Voice engine/accent/rate/pitch/volume, HUD speed/particles, Storage path, Permissions, Security toggles, Backend URL, Brain settings) are purely local React state. Only `nightMode` propagates to `App.jsx` (and even then, `App.jsx` passes `nightMode` to `SystemMonitorView`, `CommandConsoleView`, `SettingsView`, but **does NOT pass `nightMode` to `StitchBackground`, `HolographicHud3D`, `StitchTelemetryCorners`, `DashboardView`, `BrainStudioView`, `MemoryManagerView`, or `KnowledgeManagerView`** — so Stealth Crimson theme has almost no visual effect on the primary HUD!). Clicking `APPLY ALL ✓` shows a fake `"saved to system registry"` toast while discarding everything on tab change.
- **`CommandConsoleView.jsx:353` ("LEVEL UP ↑" Broken):** Clicking `LEVEL UP ↑` sends `path: '..'` relative to `WORKSPACE_ROOT`, causing an immediate `ACCESS_DENIED_PATH` security error banner every time. Also, `CommandConsoleView` offers no UI controls for `FILE_OP` (`CREATE`/`DELETE`/`MOVE`), only `LIST_DIR` and `READ_FILE` (confirmations only trigger if manually typed or invoked via API).
- **`DashboardView.jsx:41,55,210,216` (Wrong Telemetry Keys):** Reads `os.platform` (missing; backend sends `os.system`), `os.uptime_seconds` (missing; backend sends `telemetry.uptime_seconds`), and `voiceStatus.last_text` / `queue_size` (missing from `VoiceService.get_status()`), causing stale `"0h 0m 0s"` uptime and `"None yet"` text even when active.
- **Responsive & Accessibility Gaps:**
  - `StitchCommandPanel.jsx` and `App.jsx` lack keyboard focus rings, ARIA live regions for screen readers on transcripts/errors, and `HolographicHud3D` relies on clicking a `<div>` (`onClick={onCoreClick}`) without `role="button"`, `tabIndex`, or `onKeyDown` accessibility.
  - Extensive `window.confirm()` / `alert()` usage (`voiceManager` / `TrainingStudioView`) disrupts the immersive HUD aesthetic.

---

## 3. JARVIS-BRAIN Dashboard (`JARVIS-BRAIN/dashboard/`) Audit

### 3.1 Critical Runtime Bugs & Broken Data Bindings
1. **Immediate Runtime Crash in `TokenizerStudio.jsx:28`:** Calls `(data.special_tokens || []).join(', ')`, whereas `GET /api/tokenizer/config` returns `special_tokens` as a YAML dictionary (`{pad_token: "<pad>", ...}`). **Opening Tokenizer Studio throws an uncaught `TypeError` and blanks the entire React app** (no React `ErrorBoundary` wraps `App.jsx`).
2. **Broken Tokenizer Test Output (`TokenizerStudio.jsx:95-100`):** Reads `testResult.tokens` expecting integer IDs (backend returns string tokens in `tokens` and integer IDs in `token_ids`) and reads `testResult.decoded` (backend returns `decoded_text`).
3. **Broken Dataset Display (`DatasetManager.jsx:153, 182`):** Renders `file.size_mb` (undefined; backend returns `size_formatted` & `size_bytes`), `file.estimated_tokens` (undefined; backend returns `line_count`), and `sampleContent.sample_lines` (undefined; backend returns `samples`), making every inspected dataset file show `"No content preview available."`!
4. **Inverted Weight Verification Alert (`ModelStudio.jsx:78-87`):** Checks `verificationResult.verified_random` at root level, while `GET /api/model/verify_weights` nests it under `verificationResult.verification.verified_random` -> renders a **false red warning banner** claiming verification failed even when random weights succeeded!
5. **Non-Functional Training Graph & Missing Dataset Binding (`TrainingStudio.jsx:115, 199`):** Reads `telemetry.loss_history` (backend `get_status()` only sends `loss_history_count`), and fetches `datasets` without rendering a dataset selector or sending any dataset path to `/api/training/start`.
6. **Hardcoded / Missing Experiment Columns (`ExperimentManager.jsx:64-65`):** Reads `run.final_loss` and `run.duration_seconds`, neither returned by `experiment_service.list_experiments()`.
7. **Dark Mode / Layout Polish:** Visual styling (`tech-card`, cyan/slate `#060910` theme) is clean and legible, with clear empty states (`No files in datasets/...`, `No saved checkpoints found`), though missing loading/error banners on failed `fetch()` calls (most `catch` blocks only call `console.error`).

---

## 4. Desktop, Android & Windows UIs
- **`JARVIS_Desktop/`:** Clean Compose Material3 layout with canvas HUD, telemetry header, command panel, history/memory drawer, settings dialog, and device manager dialog. Missing error toast/snackbar when offline queue fails or backend errors occur; `toggleVoiceInput()` has no actual speech capture.
- **`JARVIS_Android/`:** Smooth custom `Canvas` HUD with zero allocations in `onDraw()`, gyroscope parallax smoothing, and night-mode red palette (`#FF1744`). Locked to `screenOrientation="portrait"` (`AndroidManifest.xml:36`) and uses deprecated `systemUiVisibility` flags (`MainActivity.kt:102`) instead of `WindowInsetsController`.
- **`JARVIS_Windows/main.py`:** Visually faithful PySide6 QPainter HUD, but all controls trigger scripted timers (`QTimer`) with no real backend, telemetry, or audio input.
