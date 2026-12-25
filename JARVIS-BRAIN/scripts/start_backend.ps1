# JARVIS-BRAIN Backend Startup Script
# Host: 127.0.0.1, Port: 8000

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " [JARVIS-BRAIN] Launching Local FastAPI Model Workstation " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

$BrainDir = Split-Path -Parent $PSScriptRoot
Set-Location -Path $BrainDir

# Verify Python
$PythonCmd = Get-Command python -ErrorAction SilentlyContinue
if (-not $PythonCmd) {
    Write-Error "Python executable not found in PATH. Please install Python 3.10+."
    exit 1
}

Write-Host "Using Python: $($PythonCmd.Source)" -ForegroundColor Green
Write-Host "Starting Uvicorn server on http://127.0.0.1:8000..." -ForegroundColor Yellow

python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
