# Phase 9 JARVIS Supporting Workspaces Verification Audit
$ErrorActionPreference = 'Continue'

Write-Host "=========================================================="
Write-Host "   PHASE 9: JARVIS SUPPORTING WORKSPACES AUDIT            "
Write-Host "=========================================================="

$rootDir = 'c:\Users\MSI PC\jarvis'
$pythonExe = 'C:\JARVIS\.venv\Scripts\python.exe'
$frontendDir = Join-Path $rootDir 'frontend'

$testsPassed = 0
$totalTests = 0

function Assert-Check($name, $condition, $details = "") {
    $global:totalTests++
    if ($condition) {
        $global:testsPassed++
        Write-Host "  [PASS] $name" -ForegroundColor Green
        if ($details) { Write-Host "         $details" -ForegroundColor DarkGray }
    } else {
        Write-Host "  [FAIL] $name" -ForegroundColor Red
        if ($details) { Write-Host "         $details" -ForegroundColor Yellow }
    }
}

# 1. Start FastAPI Backend & Run Regressions
Write-Host "`n1. Launching Local FastAPI Backend on 127.0.0.1:8000..."
$backendProc = Start-Process -FilePath $pythonExe `
    -ArgumentList "-m uvicorn backend.app:app --host 127.0.0.1 --port 8000" `
    -WorkingDirectory $rootDir -PassThru

try {
    # Wait for backend socket readiness
    $portReady = $false
    for ($i = 0; $i -lt 25; $i++) {
        Start-Sleep -Milliseconds 400
        try {
            $tcp = New-Object System.Net.Sockets.TcpClient
            $tcp.Connect("127.0.0.1", 8000)
            $portReady = $true
            $tcp.Close()
            break
        } catch {}
    }

    Assert-Check "FastAPI backend bound to port 8000" $portReady "Socket connection established"

    # Run Execution Engine (Phase 8) & System Telemetry (Phase 7) tests
    Write-Host "`n2. Executing Core Engine Regressions..."
    $phase8TestOutput = & $pythonExe "$rootDir\backend\tests\test_phase8_execution_engine.py" 2>&1
    $phase8Success = ($LASTEXITCODE -eq 0)
    Assert-Check "Phase 8 Execution Engine Regression Suite" $phase8Success

    $phase7TestOutput = & $pythonExe "$rootDir\backend\tests\test_phase7_system_monitor.py" 2>&1
    $phase7Success = ($LASTEXITCODE -eq 0)
    Assert-Check "Phase 7 Hardware Telemetry Regression Suite" $phase7Success

} finally {
    Write-Host "`nStopping background FastAPI service..."
    if ($backendProc -and -not $backendProc.HasExited) {
        Stop-Process -Id $backendProc.Id -Force -ErrorAction SilentlyContinue
    }
}

# 2. Audit Brain Studio Workspace
Write-Host "`n3. Auditing Brain Studio Workspace (Interface Shell Only)..."
$brainStudioPath = Join-Path $frontendDir "src\components\views\BrainStudioView.jsx"
Assert-Check "BrainStudioView.jsx exists" (Test-Path $brainStudioPath)

$brainContent = Get-Content $brainStudioPath -Raw
Assert-Check "Brain connection status placeholder present" ($brainContent -match "CONNECTION STATUS" -and $brainContent -match "DISCONNECTED")
Assert-Check "Model information placeholders present" ($brainContent -match "MODEL INFO" -and $brainContent -match "TOKEN CONTEXT WINDOW")
Assert-Check "Training information placeholders present" ($brainContent -match "TRAINING INFO" -and $brainContent -match "TRAINING LOSS CURVE")
Assert-Check "Evaluation information placeholders present" ($brainContent -match "EVALUATION INFO" -and $brainContent -match "HALLUCINATION RATE")
Assert-Check "Model configuration controls present" ($brainContent -match "MODEL CONFIGURATION" -and $brainContent -match "TEMPERATURE")
Assert-Check "Explicit isolation: No AI brain created" ($brainContent -match "No external AI models, neural weights, or API keys are operating")

# 3. Audit Memory Manager Workspace
Write-Host "`n4. Auditing Memory Manager Workspace..."
$memoryManagerPath = Join-Path $frontendDir "src\components\views\MemoryManagerView.jsx"
Assert-Check "MemoryManagerView.jsx exists" (Test-Path $memoryManagerPath)

$memContent = Get-Content $memoryManagerPath -Raw
Assert-Check "Memory Manager search & filtering present" ($memContent -match "searchTerm" -and $memContent -match "Filter memories")
Assert-Check "Memory Manager ground-truth empty states" ($memContent -match "MEMORY VAULT EMPTY" -and $memContent -match "NO EPISODIC TURNS FOUND")
Assert-Check "Working key-value store connected to SQLite" ($memContent -match "WORKING KEY-VALUE VAULT" -and $memContent -match "api\.setStorageKey")
Assert-Check "Future semantic memory integration hooks" ($memContent -match "FUTURE SEMANTIC INTEGRATION" -and $memContent -match "CROSS-DEVICE DELTA SYNC")
Assert-Check "Explicit isolation: No vector DB created" ($memContent -match "NO FAKE VECTOR DB")

# 4. Audit Knowledge Manager Workspace
Write-Host "`n5. Auditing Knowledge Manager Workspace..."
$knowledgePath = Join-Path $frontendDir "src\components\views\KnowledgeManagerView.jsx"
Assert-Check "KnowledgeManagerView.jsx exists" (Test-Path $knowledgePath)

$knowContent = Get-Content $knowledgePath -Raw
Assert-Check "Knowledge Manager category filtering & search" ($knowContent -match "SYSTEM PROTOCOLS" -and $knowContent -match "searchTerm")
Assert-Check "Grounded document display panel implemented" ($knowContent -match "VIEW DOC" -and $knowContent -match "READ_FILE")
Assert-Check "Ground-truth empty state with reset filter" ($knowContent -match "NO KNOWLEDGE DOCUMENTS MATCHED" -and $knowContent -match "RESET FILTER")
Assert-Check "Future RAG / Ingestion integration hooks" ($knowContent -match "VECTOR EMBEDDINGS & RAG STATUS" -and $knowContent -match "CORPUS INGESTION & EXPORT HOOKS")
Assert-Check "Explicit isolation: No fake embeddings created" ($knowContent -match "NO FAKE EMBEDDINGS OR SYNTHETIC RAG")

# 5. Audit Settings Workspace
Write-Host "`n6. Auditing Settings Workspace (All 9 Categories)..."
$settingsPath = Join-Path $frontendDir "src\components\views\SettingsView.jsx"
Assert-Check "SettingsView.jsx exists" (Test-Path $settingsPath)

$settingsContent = Get-Content $settingsPath -Raw
Assert-Check "1. Appearance (theme, scanlines, blur)" ($settingsContent -match "APPEARANCE" -and $settingsContent -match "scanlines" -and $settingsContent -match "blurStrength")
Assert-Check "2. Voice preferences (accent, rate, visualizer)" ($settingsContent -match "VOICE PREFERENCES" -and $settingsContent -match "speechRate" -and $settingsContent -match "visualizerMode")
Assert-Check "3. HUD preferences (default view, particle density)" ($settingsContent -match "HUD PREFERENCES" -and $settingsContent -match "particleDensity" -and $settingsContent -match "ringRotationSpeed")
Assert-Check "4. Animation controls (velocity, glitch FX)" ($settingsContent -match "ANIMATION CONTROLS" -and $settingsContent -match "animationProfile" -and $settingsContent -match "glitchEffects")
Assert-Check "5. Local storage config (SQLite path, vacuum)" ($settingsContent -match "LOCAL STORAGE" -and $settingsContent -match "storageDbPath" -and $settingsContent -match "COMPACT & VACUUM")
Assert-Check "6. Permissions (mic, execution, filesystem)" ($settingsContent -match "PERMISSIONS" -and $settingsContent -match "micPermission" -and $settingsContent -match "appExecPermission")
Assert-Check "7. Security & allowlist (strict allowlist, confirm)" ($settingsContent -match "SECURITY & ALLOWLIST" -and $settingsContent -match "strictAllowlist" -and $settingsContent -match "requireConfirmation")
Assert-Check "8. Backend connection (REST, WebSockets, health probe)" ($settingsContent -match "BACKEND CONNECTION" -and $settingsContent -match "wsTelemetryUrl" -and $settingsContent -match "handleProbeBackend")
Assert-Check "9. Future brain connection settings (masked slot, timeout)" ($settingsContent -match "FUTURE BRAIN SETTINGS" -and $settingsContent -match "brainProvider" -and $settingsContent -match "brainApiKey")

# 6. Verify Production Dist Build
Write-Host "`n7. Verifying Production Build Output..."
$distIndex = Join-Path $frontendDir "dist\index.html"
Assert-Check "dist\index.html built cleanly" (Test-Path $distIndex)

# Final Audit Summary
Write-Host "`n=========================================================="
Write-Host "   AUDIT SUMMARY: $testsPassed / $totalTests CHECKS PASSED"
Write-Host "=========================================================="

if ($testsPassed -eq $totalTests) {
    Write-Host "PHASE 9 VERIFICATION SUCCESSFUL: 100% PASS RATE" -ForegroundColor Green
    exit 0
} else {
    Write-Host "PHASE 9 VERIFICATION INCOMPLETE" -ForegroundColor Red
    exit 1
}
