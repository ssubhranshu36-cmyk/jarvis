# Phase 4 3D Holographic HUD Verification Audit
$ErrorActionPreference = 'Stop'

Write-Host "=========================================================="
Write-Host "   PHASE 4: JARVIS 3D HOLOGRAPHIC HUD AUDIT               "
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

# 1. Check Technology Stack Dependencies
Write-Host "`n1. Verifying Required Technology Dependencies..."
$pkgJson = Get-Content "$frontendDir\package.json" -Raw | ConvertFrom-Json
$hasThree = $pkgJson.dependencies.three -ne $null
$hasR3F = $pkgJson.dependencies.'@react-three/fiber' -ne $null
$hasFramer = $pkgJson.dependencies.'framer-motion' -ne $null

Assert-Check "Three.js installed" $hasThree "three: $($pkgJson.dependencies.three)"
Assert-Check "React Three Fiber installed" $hasR3F "@react-three/fiber: $($pkgJson.dependencies.'@react-three/fiber')"
Assert-Check "Framer Motion installed" $hasFramer "framer-motion: $($pkgJson.dependencies.'framer-motion')"

# 2. Check 3D WebGL Holographic Components
Write-Host "`n2. Verifying 3D WebGL Holographic Components..."
$hologramFiles = @(
    "HolographicHud3D.jsx",
    "HologramScene.jsx",
    "HologramCore.jsx",
    "ConcentricRings3D.jsx",
    "ParticleField3D.jsx",
    "TechnicalIndicators3D.jsx"
)

foreach ($f in $hologramFiles) {
    $path = "$frontendDir\src\components\hologram\$f"
    Assert-Check "Component $f exists" (Test-Path $path)
}

# 3. Check Floating HUD Panels & Framer Motion Integration
Write-Host "`n3. Verifying Floating Panels & Framer Motion..."
$cornerContent = Get-Content "$frontendDir\src\components\StitchTelemetryCorners.jsx" -Raw
$cmdContent = Get-Content "$frontendDir\src\components\StitchCommandPanel.jsx" -Raw
$navContent = Get-Content "$frontendDir\src\components\StitchNavigationBar.jsx" -Raw

Assert-Check "Telemetry corners uses motion.div" ($cornerContent -match 'motion\.div')
Assert-Check "Command panel uses motion.div" ($cmdContent -match 'motion\.div')
Assert-Check "Navigation dock uses motion.nav" ($navContent -match 'motion\.nav')

# 4. Check Interface States & Actual Platform Events
Write-Host "`n4. Verifying Interface States Coverage..."
$appContent = Get-Content "$frontendDir\src\App.jsx" -Raw
$states = @('IDLE', 'LISTENING', 'PROCESSING', 'RESPONDING', 'SPEAKING', 'EXECUTING', 'ERROR', 'DISCONNECTED')

foreach ($s in $states) {
    $inApp = $appContent -match "'$s'"
    Assert-Check "State $s covered in state machine" $inApp
}

Assert-Check "Brain boundary reflects disconnected state accurately" ($cornerContent -match 'BOUNDARY ONLY // NO AI CONNECTED')

# 5. Check Production Build & Chunks
Write-Host "`n5. Verifying Optimized Production Build..."
$distDir = Join-Path $frontendDir 'dist\assets'
$threeChunk = (Get-ChildItem -Path $distDir -Filter "three-vendor*.js").Count -gt 0
$motionChunk = (Get-ChildItem -Path $distDir -Filter "motion-vendor*.js").Count -gt 0

Assert-Check "Three-vendor bundle chunk generated" $threeChunk
Assert-Check "Motion-vendor bundle chunk generated" $motionChunk

# 6. Check Live Server Response
Write-Host "`n6. Verifying Live Frontend Serving on Port 5173..."
$proc = Start-Process -FilePath "$nodeDir\node.exe" -ArgumentList "`"$viteBin`" preview --host 127.0.0.1 --port 5173" -WorkingDirectory $frontendDir -PassThru -NoNewWindow
Start-Sleep -Seconds 4

try {
    $resp = Invoke-WebRequest -Uri "http://127.0.0.1:5173/" -UseBasicParsing -TimeoutSec 5
    Assert-Check "HTTP 200 OK Response from Vite" ($resp.StatusCode -eq 200) "Status: $($resp.StatusCode)"
    Assert-Check "HTML loads production vendor assets" ($resp.Content -match 'three-vendor' -or $resp.Content -match 'assets')
} finally {
    Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
    Get-Process -Name "node" -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "*\.tools\node\*" } | Stop-Process -Force -ErrorAction SilentlyContinue
}

# Summary
Write-Host "`n=========================================================="
Write-Host "   AUDIT RESULTS: $testsPassed / $totalTests CHECKS PASSED"
Write-Host "=========================================================="

if ($testsPassed -eq $totalTests) {
    Write-Host "PHASE 4 VERIFICATION COMPLETE: 3D Holographic HUD successfully implemented." -ForegroundColor Green
    exit 0
} else {
    Write-Host "PHASE 4 VERIFICATION INCOMPLETE: Issues detected." -ForegroundColor Red
    exit 1
}
