$ErrorActionPreference = 'Stop'
$rootDir = Split-Path -Parent $PSScriptRoot
$venv312 = Join-Path $rootDir '.venv312\Scripts\python.exe'
$venvFallback = Join-Path $rootDir '.venv\Scripts\python.exe'
$pythonExe = if (Test-Path $venv312) { $venv312 } elseif (Test-Path $venvFallback) { $venvFallback } else { 'python' }

Set-Location $rootDir
Write-Host "=========================================================="
Write-Host "   JARVIS MK-VII FASTAPI CORE BACKEND (PORT 8000)         "
Write-Host "=========================================================="
& $pythonExe -m uvicorn backend.app:app --host 127.0.0.1 --port 8000
