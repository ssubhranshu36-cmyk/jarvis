$ErrorActionPreference = 'Stop'
$rootDir = 'c:\Users\MSI PC\jarvis'
$pythonExe = 'C:\JARVIS\.venv\Scripts\python.exe'

Set-Location $rootDir
Write-Host "=========================================================="
Write-Host "   JARVIS MK-VII FASTAPI CORE BACKEND (PORT 8000)         "
Write-Host "=========================================================="
& $pythonExe -m uvicorn backend.app:app --host 127.0.0.1 --port 8000
