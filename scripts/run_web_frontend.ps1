$ErrorActionPreference = 'Stop'
$rootDir = Split-Path -Parent $PSScriptRoot
$nodeDir = Join-Path $rootDir '.tools\node'
if (Test-Path $nodeDir) { $env:PATH = "$nodeDir;" + $env:PATH }
$npmCmd = if (Test-Path (Join-Path $nodeDir 'npm.cmd')) { Join-Path $nodeDir 'npm.cmd' } else { 'npm.cmd' }
Set-Location (Join-Path $rootDir 'frontend')

Write-Host "=========================================================="
Write-Host "   JARVIS MK-VII REACT + VITE FRONTEND (PORT 5173)        "
Write-Host "=========================================================="
& $npmCmd run dev -- --host 127.0.0.1 --port 5173
