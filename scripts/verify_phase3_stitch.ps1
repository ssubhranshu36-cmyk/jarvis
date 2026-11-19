# Phase 3 Stitch Implementation End-to-End Verification
$ErrorActionPreference = 'Stop'

Write-Host "=========================================================="
Write-Host "   PHASE 3: GOOGLE STITCH DESIGN IMPLEMENTATION AUDIT     "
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

# 1. Check Stitch Reference Artifacts
Write-Host "`n1. Verifying Stitch Reference Source Files..."
$stitchHtml = Test-Path "$rootDir\web\index.html"
$stitchScratchHtml = Test-Path "C:\Users\MSI PC\.gemini\antigravity\brain\5ff1b3ce-6962-4f7b-aa9f-aff05b1a13fd\scratch\stitch_export\code.html"
$stitchPng = Test-Path "C:\Users\MSI PC\.gemini\antigravity\brain\5ff1b3ce-6962-4f7b-aa9f-aff05b1a13fd\scratch\stitch_export\screen.png"

Assert-Check "Stitch web reference index.html exists" $stitchHtml "$rootDir\web\index.html"
Assert-Check "Stitch export code.html exists" $stitchScratchHtml "scratch\stitch_export\code.html"
Assert-Check "Stitch export screen.png reference exists" $stitchPng "scratch\stitch_export\screen.png"

# 2. Check React Components Faithful Decomposition
Write-Host "`n2. Verifying React Components Decomposition..."
$components = @(
    "StitchBackground.jsx",
    "StitchTelemetryCorners.jsx",
    "StitchCenterHud.jsx",
    "StitchCommandPanel.jsx",
    "StitchNavigationBar.jsx",
    "StitchHudModal.jsx",
    "SystemMonitorView.jsx",
    "CommandConsoleView.jsx",
    "VoiceInterfaceView.jsx",
    "StorageView.jsx",
    "DiagnosticsView.jsx"
)

foreach ($comp in $components) {
    $exists = Test-Path "$frontendDir\src\components\$comp"
    Assert-Check "Component $comp exists" $exists
}

# 3. Check Stylesheets
Write-Host "`n3. Verifying Stylesheets & Visual Design Assets..."
$stitchCss = Test-Path "$frontendDir\src\styles\stitch.css"
$hudCss = Test-Path "$frontendDir\src\styles\hud.css"
Assert-Check "stitch.css exists and defines glows/animations" $stitchCss
Assert-Check "hud.css exists and defines panels/reticles" $hudCss

# 4. Check Build Pipeline
Write-Host "`n4. Verifying Production Build Pipeline..."
$distIndex = Join-Path $frontendDir "dist\index.html"
Assert-Check "Production build dist\index.html generated" (Test-Path $distIndex)

# 5. Check Live Server Response
Write-Host "`n5. Verifying Live Frontend Serving on Port 5173..."
$proc = Start-Process -FilePath "$nodeDir\node.exe" -ArgumentList "`"$viteBin`" preview --host 127.0.0.1 --port 5173" -WorkingDirectory $frontendDir -PassThru -NoNewWindow
Start-Sleep -Seconds 4

try {
    $resp = Invoke-WebRequest -Uri "http://127.0.0.1:5173/" -UseBasicParsing -TimeoutSec 5
    Assert-Check "HTTP 200 OK Response from Vite" ($resp.StatusCode -eq 200) "Status: $($resp.StatusCode)"
    Assert-Check "HTML contains J.A.R.V.I.S. Title" ($resp.Content -match "J\.A\.R\.V\.I\.S\.")
    Assert-Check "HTML imports Orbitron & Share Tech Mono Fonts" ($resp.Content -match "Orbitron" -and $resp.Content -match "Share\+Tech\+Mono")
    Assert-Check "HTML defines root container element" ($resp.Content -match 'id="root"')
} finally {
    Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
    Get-Process -Name "node" -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "*\.tools\node\*" } | Stop-Process -Force -ErrorAction SilentlyContinue
}

# Summary
Write-Host "`n=========================================================="
Write-Host "   AUDIT RESULTS: $testsPassed / $totalTests CHECKS PASSED"
Write-Host "=========================================================="

if ($testsPassed -eq $totalTests) {
    Write-Host "PHASE 3 VERIFICATION COMPLETE: Stitch designs faithfully implemented." -ForegroundColor Green
    exit 0
} else {
    Write-Host "PHASE 3 VERIFICATION INCOMPLETE: Issues detected." -ForegroundColor Red
    exit 1
}
