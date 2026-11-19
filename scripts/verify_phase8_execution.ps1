# Phase 8 JARVIS Local Execution Engine Verification Audit
$ErrorActionPreference = 'Continue'

Write-Host "=========================================================="
Write-Host "   PHASE 8: JARVIS LOCAL EXECUTION ENGINE AUDIT          "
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

# 1. Start FastAPI Backend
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

    # 2. Run Phase 8 Dedicated Execution Engine Tests
    Write-Host "`n2. Executing Phase 8 Local Execution Engine Test Suite..."
    $phase8TestOutput = & $pythonExe "$rootDir\backend\tests\test_phase8_execution_engine.py" 2>&1
    $phase8Success = ($LASTEXITCODE -eq 0)
    Write-Host ($phase8TestOutput -join "`n")
    Assert-Check "Phase 8 Local Execution Engine Test Suite" $phase8Success

    # 3. Run Phase 7 Hardware & Telemetry Regression Tests
    Write-Host "`n3. Executing Phase 7 Hardware Telemetry Regression Suite..."
    $phase7TestOutput = & $pythonExe "$rootDir\backend\tests\test_phase7_system_monitor.py" 2>&1
    $phase7Success = ($LASTEXITCODE -eq 0)
    Write-Host ($phase7TestOutput -join "`n")
    Assert-Check "Phase 7 System Telemetry Regression Suite" $phase7Success

    # 4. Run Phase 2 Foundation Integration Regression Tests
    Write-Host "`n4. Executing Core API Foundation Regression Tests..."
    $phase2TestOutput = & $pythonExe "$rootDir\backend\tests\test_api_integration.py" 2>&1
    $phase2Success = ($LASTEXITCODE -eq 0)
    Write-Host ($phase2TestOutput -join "`n")
    Assert-Check "Phase 2 Foundation API Regression Suite" $phase2Success

} finally {
    Write-Host "`nStopping background FastAPI service..."
    if ($backendProc -and -not $backendProc.HasExited) {
        Stop-Process -Id $backendProc.Id -Force -ErrorAction SilentlyContinue
    }
}

# 5. Verify Frontend Components & Production Build
Write-Host "`n5. Verifying Frontend Components & Production Build..."
$distIndex = Join-Path $frontendDir "dist\index.html"
$cmdConsole = Join-Path $frontendDir "src\components\CommandConsoleView.jsx"
$stitchCmd = Join-Path $frontendDir "src\components\StitchCommandPanel.jsx"
$apiService = Join-Path $frontendDir "src\services\api.js"

Assert-Check "CommandConsoleView.jsx exists" (Test-Path $cmdConsole)
Assert-Check "StitchCommandPanel.jsx exists" (Test-Path $stitchCmd)
Assert-Check "Frontend API client exists" (Test-Path $apiService)
Assert-Check "Production dist\index.html built" (Test-Path $distIndex)

# Inspect code content for security and confirmation features
$consoleContent = Get-Content $cmdConsole -Raw
Assert-Check "Command Center implements Confirmation Guard" ($consoleContent -match "CONFIRMATION REQUIRED" -and $consoleContent -match "handleConfirmAction")
Assert-Check "Command Center has Filesystem Explorer" ($consoleContent -match "FILESYSTEM" -and $consoleContent -match "LIST_DIR")
Assert-Check "Command Center has Allowlisted System Commands" ($consoleContent -match "SYSTEM CLI" -and $consoleContent -match "SYSTEM_CMD")
Assert-Check "Command Center connects to SQLite Execution Audit" ($consoleContent -match "IMMUTABLE SQLITE EXECUTION AUDIT TRAIL")

# Final Audit Summary
Write-Host "`n=========================================================="
Write-Host "   AUDIT SUMMARY: $testsPassed / $totalTests CHECKS PASSED"
Write-Host "=========================================================="

if ($testsPassed -eq $totalTests) {
    Write-Host "PHASE 8 VERIFICATION SUCCESSFUL: 100% PASS RATE" -ForegroundColor Green
    exit 0
} else {
    Write-Host "PHASE 8 VERIFICATION INCOMPLETE" -ForegroundColor Red
    exit 1
}
