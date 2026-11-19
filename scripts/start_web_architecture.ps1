# JARVIS MK-VII Complete Web-First Architecture Launcher
$ErrorActionPreference = 'Stop'

Write-Host "=========================================================="
Write-Host "   JARVIS MK-VII WEB-FIRST SYSTEM INITIALIZATION          "
Write-Host "=========================================================="

$pythonExe = 'C:\JARVIS\.venv\Scripts\python.exe'
$nodeDir = 'c:\Users\MSI PC\jarvis\.tools\node'
$rootDir = 'c:\Users\MSI PC\jarvis'
$frontendDir = Join-Path $rootDir 'frontend'

# 1. Start Python FastAPI Backend on Port 8000
$port8000Active = $false
try {
    $tcp = New-Object System.Net.Sockets.TcpClient
    $tcp.Connect("127.0.0.1", 8000)
    $port8000Active = $true
    $tcp.Close()
} catch {
    $port8000Active = $false
}

if (-not $port8000Active) {
    Write-Host "[1/2] Launching Modular FastAPI Backend on port 8000..."
    $backendProc = Start-Process -FilePath $pythonExe `
        -ArgumentList "-m uvicorn backend.app:app --host 127.0.0.1 --port 8000" `
        -WorkingDirectory $rootDir -PassThru -WindowStyle Hidden
    Start-Sleep -Seconds 3
    Write-Host "      Backend running at http://127.0.0.1:8000"
} else {
    Write-Host "[1/2] Backend already running on port 8000."
}

# 2. Check Initial Health
Write-Host "Probing initial health check at http://127.0.0.1:8000/api/health ..."
try {
    $health = Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/health" -Method Get
    Write-Host "Health Check: $($health.status)"
    Write-Host "Modules: System Monitoring=$($health.modules.system_monitoring), Voice=$($health.modules.voice_services), Storage=$($health.modules.local_storage), Brain Boundary=$($health.modules.brain_adapter_boundary)"
} catch {
    Write-Warning "Health probe failed: $_"
}

# 3. Start Vite Dev Server on Port 5173
Write-Host "`n[2/2] Launching React + Vite Frontend on port 5173..."
$env:PATH = "$nodeDir;" + $env:PATH
Set-Location $frontendDir
& "$nodeDir\npm.cmd" run dev -- --host 127.0.0.1 --port 5173
