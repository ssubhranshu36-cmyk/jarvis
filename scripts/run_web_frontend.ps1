$ErrorActionPreference = 'Stop'
$nodeDir = 'c:\Users\MSI PC\jarvis\.tools\node'
$env:PATH = "$nodeDir;" + $env:PATH
Set-Location 'c:\Users\MSI PC\jarvis\frontend'

Write-Host "=========================================================="
Write-Host "   JARVIS MK-VII REACT + VITE FRONTEND (PORT 5173)        "
Write-Host "=========================================================="
& "$nodeDir\npm.cmd" run dev -- --host 127.0.0.1 --port 5173
