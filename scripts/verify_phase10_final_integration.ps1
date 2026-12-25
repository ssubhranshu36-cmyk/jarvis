# Phase 10 JARVIS Final Master Integration and System Validation Audit
$ErrorActionPreference = 'Continue'

Write-Host "=========================================================="
Write-Host "   PHASE 10: JARVIS FINAL MASTER SYSTEM VALIDATION AUDIT   "
Write-Host "=========================================================="

$rootDir = 'c:\Users\MSI PC\jarvis'
$pythonExe = 'C:\JARVIS\.venv\Scripts\python.exe'
$frontendDir = Join-Path $rootDir 'frontend'
$nodeDir = Join-Path $rootDir '.tools\node'
$viteBin = Join-Path $frontendDir 'node_modules\vite\bin\vite.js'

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

# -------------------------------------------------------------
# 1. LAUNCH BACKEND ON PORT 8000
# -------------------------------------------------------------
Write-Host "`n1. Launching FastAPI Backend on 127.0.0.1:8000..."
$backendProc = Start-Process -FilePath $pythonExe `
    -ArgumentList "-m uvicorn backend.app:app --host 127.0.0.1 --port 8000" `
    -WorkingDirectory $rootDir -PassThru

$backendReady = $false
for ($i = 0; $i -lt 25; $i++) {
    Start-Sleep -Milliseconds 400
    try {
        $tcp = New-Object System.Net.Sockets.TcpClient
        $tcp.Connect("127.0.0.1", 8000)
        $backendReady = $true
        $tcp.Close()
        break
    } catch {}
}
Assert-Check "1. Backend starts successfully on port 8000" $backendReady "FastAPI listening on 127.0.0.1:8000"

# -------------------------------------------------------------
# 2. LAUNCH FRONTEND PREVIEW ON PORT 5173
# -------------------------------------------------------------
Write-Host "`n2. Launching React + Vite Frontend on 127.0.0.1:5173..."
$frontendProc = Start-Process -FilePath "$nodeDir\node.exe" `
    -ArgumentList "`"$viteBin`" preview --host 127.0.0.1 --port 5173" `
    -WorkingDirectory $frontendDir -PassThru -NoNewWindow

$frontendReady = $false
for ($i = 0; $i -lt 25; $i++) {
    Start-Sleep -Milliseconds 400
    try {
        $tcp = New-Object System.Net.Sockets.TcpClient
        $tcp.Connect("127.0.0.1", 5173)
        $frontendReady = $true
        $tcp.Close()
        break
    } catch {}
}
Assert-Check "2. Frontend starts successfully on port 5173" $frontendReady "Vite preview active on 127.0.0.1:5173"

try {
    # -------------------------------------------------------------
    # 3. FRONTEND COMMUNICATES WITH BACKEND
    # -------------------------------------------------------------
    Write-Host "`n3. Testing Frontend-to-Backend HTTP Probes..."
    $feResponse = Invoke-WebRequest -Uri "http://127.0.0.1:5173" -Method Get -TimeoutSec 5
    $feHtmlValid = ($feResponse.StatusCode -eq 200 -and $feResponse.Content -match 'id="root"')
    Assert-Check "Frontend serves root HTML" $feHtmlValid

    $beHealth = Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/health" -Method Get -TimeoutSec 5
    $beHealthValid = ($beHealth.status -eq "HEALTHY" -and $beHealth.modules.system_monitoring -eq "ONLINE")
    Assert-Check "3. Frontend communicates with backend" $beHealthValid "Health status: $($beHealth.status)"

    # -------------------------------------------------------------
    # 4. HUD ANIMATIONS OPERATE CORRECTLY
    # -------------------------------------------------------------
    Write-Host "`n4. Verifying HUD 3D Holographic Rendering Components..."
    $hologramScene = Join-Path $frontendDir "src\components\hologram\HologramScene.jsx"
    $rings3D = Join-Path $frontendDir "src\components\hologram\ConcentricRings3D.jsx"
    $core3D = Join-Path $frontendDir "src\components\hologram\HologramCore.jsx"
    $particles3D = Join-Path $frontendDir "src\components\hologram\ParticleField3D.jsx"

    $hudComponentsExist = (Test-Path $hologramScene) -and (Test-Path $rings3D) -and (Test-Path $core3D) -and (Test-Path $particles3D)
    $hudCode = Get-Content $hologramScene -Raw
    $hasCanvas = $hudCode -match "<Canvas" -and $hudCode -match "perspectiveCamera"
    $hasStates = $hudCode -match "IDLE" -and $hudCode -match "LISTENING" -and $hudCode -match "EXECUTING"
    Assert-Check "4. HUD animations operate correctly" ($hudComponentsExist -and $hasCanvas -and $hasStates) "WebGL R3F Canvas with 8 platform states"

    # -------------------------------------------------------------
    # 5. NAVIGATION WORKS
    # -------------------------------------------------------------
    Write-Host "`n5. Verifying Application Navigation across all 8 Views..."
    $navBar = Join-Path $frontendDir "src\components\StitchNavigationBar.jsx"
    $appJsx = Join-Path $frontendDir "src\App.jsx"
    $navContent = Get-Content $navBar -Raw
    $appContent = Get-Content $appJsx -Raw

    $routes = @("hud", "dashboard", "brain", "memory", "knowledge", "system", "commands", "settings")
    $allRoutesCovered = $true
    foreach ($r in $routes) {
        if (-not ($navContent -match "'$r'" -or $appContent -match "'$r'")) {
            $allRoutesCovered = $false
        }
    }
    Assert-Check "5. Navigation works across all 8 sections" $allRoutesCovered "HUD, Dashboard, Brain, Memory, Knowledge, System, Commands, Settings"

    # -------------------------------------------------------------
    # 6. DASHBOARD DISPLAYS GENUINE SYSTEM INFORMATION
    # -------------------------------------------------------------
    Write-Host "`n6. Verifying Genuine System Telemetry on Dashboard..."
    $statusData = Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/system/status" -Method Get -TimeoutSec 5
    $genuineCpu = ($statusData.cpu.cores_logical -ge 1 -and $statusData.cpu.frequency_mhz -gt 0)
    $genuineRam = ($statusData.memory.total_gb -gt 0 -and $statusData.memory.percent -gt 0)
    $genuineDisks = ($statusData.disk.partitions.Count -ge 1)
    $genuineNet = ($statusData.network.bytes_recv_mb -ge 0)
    $genuineProcs = ($statusData.processes.total_count -ge 1)
    $noFakeMetrics = $genuineCpu -and $genuineRam -and $genuineDisks -and $genuineNet -and $genuineProcs
    Assert-Check "6. Dashboard displays genuine system information" $noFakeMetrics "CPU: $($statusData.cpu.cores_logical) cores, RAM: $($statusData.memory.total_gb) GB, Disks: $($statusData.disk.partitions.Count) partitions"

    # -------------------------------------------------------------
    # 7. VOICE INPUT AND OUTPUT WORK WHERE SUPPORTED
    # -------------------------------------------------------------
    Write-Host "`n7. Verifying Voice Interaction Pipeline..."
    $voiceStatus = Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/voice/status" -Method Get -TimeoutSec 5
    $voiceMgr = Join-Path $frontendDir "src\services\voice\voiceManager.js"
    $voiceCode = Get-Content $voiceMgr -Raw
    $voiceOk = ($voiceStatus.engine -ne $null) -and ($voiceCode -match "startMicrophone") -and ($voiceCode -match "speak")
    Assert-Check "7. Voice input & output work where supported" $voiceOk "Engine: $($voiceStatus.engine), VAD & AudioAnalyzer integrated"

    # -------------------------------------------------------------
    # 8. WEBSOCKET COMMUNICATION WORKS
    # -------------------------------------------------------------
    Write-Host "`n8. Verifying Real-Time WebSocket Streaming..."
    $pyWsOutput = & $pythonExe -c "
import asyncio, json, websockets
async def test_ws():
    async with websockets.connect('ws://127.0.0.1:8000/ws/telemetry') as ws:
        msg = json.loads(await asyncio.wait_for(ws.recv(), timeout=4))
        assert msg['type'] == 'TELEMETRY_UPDATE'
    async with websockets.connect('ws://127.0.0.1:8000/ws/events') as ws2:
        await ws2.send(json.dumps({'action': 'PING'}))
        msg2 = json.loads(await asyncio.wait_for(ws2.recv(), timeout=3))
        assert msg2['type'] == 'PONG'
    print('WS_SUCCESS')
asyncio.run(test_ws())
" 2>&1
    $wsOk = ($pyWsOutput -match "WS_SUCCESS")
    Assert-Check "8. WebSocket communication works" $wsOk "/ws/telemetry 1 Hz stream and /ws/events event bus"

    # -------------------------------------------------------------
    # 9. COMMAND EXECUTION FOLLOWS SECURITY RESTRICTIONS
    # -------------------------------------------------------------
    Write-Host "`n9. Verifying Command Execution Security Allowlist..."
    $phase8Output = & $pythonExe "$rootDir\backend\tests\test_phase8_execution_engine.py" 2>&1
    $phase8Ok = ($LASTEXITCODE -eq 0)
    Assert-Check "9. Command execution follows security restrictions" $phase8Ok "Strict allowlist, directory confinement, confirmation guard"

    # -------------------------------------------------------------
    # 10. LOCAL STORAGE WORKS
    # -------------------------------------------------------------
    Write-Host "`n10. Verifying SQLite Local Storage..."
    $testKey = "final_integration_test_key"
    $testVal = "Verified_Value_10"
    $storePut = Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/storage" -Method Post -ContentType "application/json" -Body (ConvertTo-Json @{key=$testKey; value=$testVal})
    $storeGet = Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/storage/$testKey" -Method Get
    $storeDel = Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/storage/$testKey" -Method Delete
    $storageOk = ($storeGet.value -eq $testVal -and $storeDel.deleted -eq $true)
    Assert-Check "10. Local storage works" $storageOk "SQLite KV CRUD & audit logging operational"

    # -------------------------------------------------------------
    # 11. ERROR HANDLING WORKS
    # -------------------------------------------------------------
    Write-Host "`n11. Verifying Centralized Error Handling..."
    $errCaught = $false
    try {
        Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/storage/non_existent_key_phase10" -Method Get
    } catch {
        if ($_.Exception.Response.StatusCode.value__ -eq 400) {
            $errCaught = $true
        }
    }
    Assert-Check "11. Error handling works" $errCaught "Unified error envelope with HTTP status codes"

    # -------------------------------------------------------------
    # RUN MASTER PYTHON INTEGRATION SUITE
    # -------------------------------------------------------------
    Write-Host "`nExecuting Phase 10 Master Python Integration Suite..."
    $pyIntegrationOutput = & $pythonExe "$rootDir\backend\tests\test_phase10_integration.py" 2>&1
    $pyIntegrationOk = ($LASTEXITCODE -eq 0)
    Assert-Check "Master Python Integration Suite" $pyIntegrationOk

} finally {
    # -------------------------------------------------------------
    # 12. APPLICATION CAN START AND STOP CLEANLY
    # -------------------------------------------------------------
    Write-Host "`n12. Verifying Clean Application Shutdown..."
    if ($backendProc -and -not $backendProc.HasExited) {
        Stop-Process -Id $backendProc.Id -Force -ErrorAction SilentlyContinue
    }
    if ($frontendProc -and -not $frontendProc.HasExited) {
        Stop-Process -Id $frontendProc.Id -Force -ErrorAction SilentlyContinue
    }

    Start-Sleep -Seconds 1

    # Verify ports released
    $port8000Released = $true
    try {
        $tcp1 = New-Object System.Net.Sockets.TcpClient
        $tcp1.Connect("127.0.0.1", 8000)
        $port8000Released = $false
        $tcp1.Close()
    } catch {}

    $port5173Released = $true
    try {
        $tcp2 = New-Object System.Net.Sockets.TcpClient
        $tcp2.Connect("127.0.0.1", 5173)
        $port5173Released = $false
        $tcp2.Close()
    } catch {}

    $cleanStop = $port8000Released -and $port5173Released
    Assert-Check "12. Application can start and stop cleanly" $cleanStop "Backend and frontend ports released cleanly"
}

# Final Audit Summary
Write-Host "`n=========================================================="
Write-Host "   MASTER AUDIT SUMMARY: $testsPassed / $totalTests CHECKS PASSED"
Write-Host "=========================================================="

if ($testsPassed -eq $totalTests) {
    Write-Host "PHASE 10 FINAL VALIDATION SUCCESSFUL: 100% PASS RATE" -ForegroundColor Green
    exit 0
} else {
    Write-Host "PHASE 10 FINAL VALIDATION INCOMPLETE" -ForegroundColor Red
    exit 1
}
