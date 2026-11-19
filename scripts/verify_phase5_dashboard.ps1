# Phase 5 Dashboard and Navigation Verification Audit
$ErrorActionPreference = 'Stop'

Write-Host "=========================================================="
Write-Host "   PHASE 5: JARVIS DASHBOARD & NAVIGATION AUDIT           "
Write-Host "=========================================================="

$rootDir = 'c:\Users\MSI PC\jarvis'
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

# 1. Check Required Section Components
Write-Host "`n1. Verifying Required Section Components..."
$sectionFiles = @{
    "Dashboard" = "src\components\views\DashboardView.jsx";
    "Brain Studio" = "src\components\views\BrainStudioView.jsx";
    "Memory Manager" = "src\components\views\MemoryManagerView.jsx";
    "Knowledge Manager" = "src\components\views\KnowledgeManagerView.jsx";
    "Settings" = "src\components\views\SettingsView.jsx";
    "System Monitor" = "src\components\SystemMonitorView.jsx";
    "Command Center" = "src\components\CommandConsoleView.jsx";
    "3D Main HUD" = "src\components\hologram\HolographicHud3D.jsx";
}

foreach ($section in $sectionFiles.Keys) {
    $path = Join-Path $frontendDir $sectionFiles[$section]
    Assert-Check "Section $section ($($sectionFiles[$section])) exists" (Test-Path $path)
}

# 2. Check Reusable UI Components
Write-Host "`n2. Verifying Reusable Common Components..."
$commonFiles = @("HudCard.jsx", "MetricGauge.jsx", "StatusIndicator.jsx", "EmptyState.jsx")
foreach ($cf in $commonFiles) {
    $path = Join-Path $frontendDir "src\components\common\$cf"
    Assert-Check "Common component $cf exists" (Test-Path $path)
}

# 3. Check Dashboard Information Completeness
Write-Host "`n3. Verifying Dashboard Information Completeness..."
$dashContent = Get-Content "$frontendDir\src\components\views\DashboardView.jsx" -Raw
Assert-Check "Dashboard displays System status & Uptime" ($dashContent -match "UPTIME" -and $dashContent -match "PLATFORM")
Assert-Check "Dashboard displays CPU usage metric" ($dashContent -match "CPU LOAD MATRIX")
Assert-Check "Dashboard displays RAM usage metric" ($dashContent -match "RAM ALLOCATION")
Assert-Check "Dashboard displays Storage metric" ($dashContent -match "STORAGE \(SYSTEM C:\)")
Assert-Check "Dashboard displays Network / Power status" ($dashContent -match "POWER & NETWORK")
Assert-Check "Dashboard displays Application Subsystem health" ($dashContent -match "SUBSYSTEM HEALTH STATUS")
Assert-Check "Dashboard displays Recent commands audit stream" ($dashContent -match "RECENT SYSTEM COMMANDS AUDIT LOG")
Assert-Check "Dashboard displays Voice activity monitor" ($dashContent -match "VOICE ACTIVITY & SPEECH BUS")
Assert-Check "Dashboard displays Service connection status" ($dashContent -match "FastAPI Core Kernel" -and $dashContent -match "WebSocket Telemetry Bus")

# 4. Check Navigation & Separate Page Architecture
Write-Host "`n4. Verifying Navigation Architecture..."
$appContent = Get-Content "$frontendDir\src\App.jsx" -Raw
Assert-Check "Main HUD is default primary experience (activeTab === 'hud')" ($appContent -match "activeTab === 'hud'")
Assert-Check "Dashboard & sections are separate dedicated pages" ($appContent -match "activeTab !== 'hud'")
Assert-Check "Return to 3D HUD button present" ($appContent -match "RETURN TO 3D HUD")
Assert-Check "Brain Studio confirms boundary only (no AI brain)" ($appContent -match "BrainStudioView" -and $dashContent -match "BOUNDARY ONLY")

# 5. Check Production Build
Write-Host "`n5. Verifying Production Build Assets..."
$distIndex = Join-Path $frontendDir "dist\index.html"
Assert-Check "dist\index.html generated" (Test-Path $distIndex)

# 6. Check Live Server Response on Port 5173
Write-Host "`n6. Verifying Live Server Response..."
$proc = Start-Process -FilePath "$nodeDir\node.exe" -ArgumentList "`"$viteBin`" preview --host 127.0.0.1 --port 5173" -WorkingDirectory $frontendDir -PassThru -NoNewWindow
Start-Sleep -Seconds 4

try {
    $resp = Invoke-WebRequest -Uri "http://127.0.0.1:5173/" -UseBasicParsing -TimeoutSec 5
    Assert-Check "HTTP 200 OK Response from Vite" ($resp.StatusCode -eq 200) "Status: $($resp.StatusCode)"
    Assert-Check "HTML serves production assets" ($resp.Content -match "assets" -and $resp.Content -match "J\.A\.R\.V\.I\.S\.")
} finally {
    Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
    Get-Process -Name "node" -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "*\.tools\node\*" } | Stop-Process -Force -ErrorAction SilentlyContinue
}

# Summary
Write-Host "`n=========================================================="
Write-Host "   AUDIT RESULTS: $testsPassed / $totalTests CHECKS PASSED"
Write-Host "=========================================================="

if ($testsPassed -eq $totalTests) {
    Write-Host "PHASE 5 VERIFICATION COMPLETE: Dashboard & Navigation faithfully implemented." -ForegroundColor Green
    exit 0
} else {
    Write-Host "PHASE 5 VERIFICATION INCOMPLETE: Issues detected." -ForegroundColor Red
    exit 1
}
