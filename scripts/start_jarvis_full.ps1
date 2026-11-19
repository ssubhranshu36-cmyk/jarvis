# JARVIS MK-VII Complete System Launcher (Backend + Compose Desktop Client)
$ErrorActionPreference = 'Stop'

Write-Host "=========================================================="
Write-Host "   JARVIS MK-VII HOLOGRAPHIC DESKTOP & SHARED BACKEND     "
Write-Host "=========================================================="

# 1. Start Shared FastAPI Backend if not already running on port 8000
$portActive = $false
try {
    $tcp = New-Object System.Net.Sockets.TcpClient
    $tcp.Connect("127.0.0.1", 8000)
    $portActive = $true
    $tcp.Close()
} catch {
    $portActive = $false
}

if (-not $portActive) {
    Write-Host "[1/2] Launching Shared FastAPI Backend..."
    $backendProcess = Start-Process -FilePath "C:\JARVIS\.venv\Scripts\python.exe" `
        -ArgumentList "-m uvicorn app:app --host 127.0.0.1 --port 8000" `
        -WorkingDirectory "c:\Users\MSI PC\jarvis\JARVIS_Backend" `
        -PassThru -WindowStyle Hidden
    Start-Sleep -Seconds 2
    Write-Host "      Backend active at http://127.0.0.1:8000"
} else {
    Write-Host "[1/2] Shared FastAPI Backend already active on port 8000."
}

# 2. Launch Kotlin Compose Desktop HUD
Write-Host "[2/2] Launching JARVIS MK-VII Holographic Desktop Interface..."
$env:JAVA_HOME = 'c:\Users\MSI PC\jarvis\.tools\jdk-17'
$env:PATH = "$env:JAVA_HOME\bin;" + $env:PATH
Set-Location 'c:\Users\MSI PC\jarvis\JARVIS_Desktop'
.\gradlew.bat run
