$ErrorActionPreference = 'Stop'
$backendDir = 'c:\Users\MSI PC\jarvis\JARVIS_Backend'
$pythonExe = 'C:\JARVIS\.venv\Scripts\python.exe'

Write-Host "Starting JARVIS Shared FastAPI Backend on http://127.0.0.1:8000 ..."
Set-Location $backendDir
& $pythonExe -m uvicorn app:app --host 127.0.0.1 --port 8000
