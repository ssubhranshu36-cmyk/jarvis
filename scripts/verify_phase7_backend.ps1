# Phase 7 JARVIS Local Backend and System Monitor Verification Audit
$ErrorActionPreference = 'Continue'

Write-Host "=========================================================="
Write-Host "   PHASE 7: JARVIS LOCAL BACKEND & SYSTEM MONITOR AUDIT   "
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

    # 2. Run Phase 7 Dedicated System Monitor & REST API Tests
    Write-Host "`n2. Executing Phase 7 System Monitor & Hardware Tests..."
    $phase7TestOutput = & $pythonExe "$rootDir\backend\tests\test_phase7_system_monitor.py" 2>&1
    $phase7Success = ($LASTEXITCODE -eq 0)
    Write-Host ($phase7TestOutput -join "`n")
    Assert-Check "Phase 7 System Monitor Test Suite" $phase7Success

    # 3. Run Phase 2 Foundation Integration Regression Tests
    Write-Host "`n3. Executing Core API Foundation Regression Tests..."
    $phase2TestOutput = & $pythonExe "$rootDir\backend\tests\test_api_integration.py" 2>&1
    $phase2Success = ($LASTEXITCODE -eq 0)
    Write-Host ($phase2TestOutput -join "`n")
    Assert-Check "Foundation API Regression Suite" $phase2Success

} finally {
    Write-Host "`nStopping background FastAPI service..."
    if ($backendProc -and -not $backendProc.HasExited) {
        Stop-Process -Id $backendProc.Id -Force -ErrorAction SilentlyContinue
    }
}

# 4. Verify Frontend Integration & Dist Artifacts
Write-Host "`n4. Verifying Frontend Components & Production Build..."
$distIndex = Join-Path $frontendDir "dist\index.html"
$sysView = Join-Path $frontendDir "src\components\SystemMonitorView.jsx"
$dashView = Join-Path $frontendDir "src\components\views\DashboardView.jsx"
$apiService = Join-Path $frontendDir "src\services\api.js"

Assert-Check "SystemMonitorView.jsx exists" (Test-Path $sysView)
Assert-Check "DashboardView.jsx exists" (Test-Path $dashView)
Assert-Check "Frontend API client exists" (Test-Path $apiService)
Assert-Check "Production dist\index.html built" (Test-Path $distIndex)

# Inspect code content for genuine metrics
$sysViewContent = Get-Content $sysView -Raw
Assert-Check "SystemMonitorView displays per-core matrix" ($sysViewContent -match "PER-CORE LOGICAL UTILIZATION MATRIX")
Assert-Check "SystemMonitorView displays genuine processes" ($sysViewContent -match "TOP RUNNING PROCESSES" -and $sysViewContent -match "proc\.memory_percent")
Assert-Check "SystemMonitorView displays multi-drive partitions" ($sysViewContent -match "STORAGE PARTITIONS & DRIVES")
Assert-Check "SystemMonitorView displays network adapters & I/O" ($sysViewContent -match "NETWORK INTERFACES & I/O")

# Final Audit Summary
Write-Host "`n=========================================================="
Write-Host "   AUDIT SUMMARY: $testsPassed / $totalTests CHECKS PASSED"
Write-Host "=========================================================="

if ($testsPassed -eq $totalTests) {
    Write-Host "PHASE 7 VERIFICATION SUCCESSFUL: 100% PASS RATE" -ForegroundColor Green
    exit 0
} else {
    Write-Host "PHASE 7 VERIFICATION INCOMPLETE" -ForegroundColor Red
    exit 1
}
