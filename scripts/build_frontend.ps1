$ErrorActionPreference = 'Stop'
$nodeDir = 'c:\Users\MSI PC\jarvis\.tools\node'
$env:PATH = "$nodeDir;" + $env:PATH
Set-Location 'c:\Users\MSI PC\jarvis\frontend'
Write-Host "Building React + Vite frontend..."
& "$nodeDir\npm.cmd" run build
