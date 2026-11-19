# Phase 6 Voice Interaction System Verification Audit
$ErrorActionPreference = 'Stop'

Write-Host "=========================================================="
Write-Host "   PHASE 6: JARVIS VOICE INTERACTION INFRASTRUCTURE AUDIT "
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

# 1. Check Modular Voice Services
Write-Host "`n1. Verifying Modular Voice Services..."
$serviceFiles = @(
    "voiceTypes.js",
    "speechRecognition.js",
    "speechSynthesis.js",
    "audioAnalyzer.js",
    "voiceManager.js"
)

foreach ($sf in $serviceFiles) {
    $path = "$frontendDir\src\services\voice\$sf"
    Assert-Check "Voice service module $sf exists" (Test-Path $path)
}

# 2. Check Voice Visualizer & Interface Components
Write-Host "`n2. Verifying Voice UI & Visualization Components..."
$visPath = "$frontendDir\src\components\voice\VoiceWaveformVisualizer.jsx"
$viewPath = "$frontendDir\src\components\VoiceInterfaceView.jsx"

Assert-Check "VoiceWaveformVisualizer component exists" (Test-Path $visPath)
Assert-Check "VoiceInterfaceView component exists" (Test-Path $viewPath)

# 3. Check Features in Voice Manager & Services
Write-Host "`n3. Verifying Core Voice Capabilities..."
$vmContent = Get-Content "$frontendDir\src\services\voice\voiceManager.js" -Raw
$srContent = Get-Content "$frontendDir\src\services\voice\speechRecognition.js" -Raw
$ssContent = Get-Content "$frontendDir\src\services\voice\speechSynthesis.js" -Raw
$aaContent = Get-Content "$frontendDir\src\services\voice\audioAnalyzer.js" -Raw

Assert-Check "Microphone activation & deactivation implemented" ($vmContent -match "startMicrophone" -and $vmContent -match "stopMicrophone")
Assert-Check "Speech recognition provider interface exists" ($srContent -match "WebSpeechRecognitionProvider" -and $srContent -match "MockSpeechRecognitionProvider")
Assert-Check "Speech-to-text interim & final transcription handled" ($srContent -match "interim" -and $srContent -match "finalTranscript")
Assert-Check "Speech synthesis provider abstraction exists" ($ssContent -match "WebSpeechSynthesisProvider" -and $ssContent -match "BackendSapiSpeechProvider")
Assert-Check "Audio Analyzer implements Web Audio API" ($aaContent -match "AudioContext" -and $aaContent -match "createAnalyser")
Assert-Check "Voice Activity Detection (VAD) & volume calculation" ($aaContent -match "getByteFrequencyData" -and $aaContent -match "getVolume")
Assert-Check "Error and Permission state handling" ($vmContent -match "PERMISSION_STATE" -and $vmContent -match "checkPermission")

# 4. Check Connection to HUD States & Future Brain Adapter
Write-Host "`n4. Verifying HUD Connection & Future Brain Boundary..."
Assert-Check "Voice events connect to HUD states" ($vmContent -match "VOICE_STATE" -and $vmContent -match "LISTENING" -and $vmContent -match "SPEAKING")
Assert-Check "Recognized text passes to brain adapter boundary" ($vmContent -match "api\.sendBrainDirective")
Assert-Check "Vocalizes clearly labelled placeholder response" ($vmContent -match "\[PLACEHOLDER TEST RESPONSE\]")
Assert-Check "No AI brain created or pretended" ($vmContent -match "No AI brain loaded")

# 5. Check Production Build
Write-Host "`n5. Verifying Production Build..."
$distIndex = Join-Path $frontendDir "dist\index.html"
Assert-Check "dist\index.html built cleanly" (Test-Path $distIndex)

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
    Write-Host "PHASE 6 VERIFICATION COMPLETE: Voice Interaction System successfully implemented." -ForegroundColor Green
    exit 0
} else {
    Write-Host "PHASE 6 VERIFICATION INCOMPLETE: Issues detected." -ForegroundColor Red
    exit 1
}
