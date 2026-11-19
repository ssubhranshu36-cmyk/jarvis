$ErrorActionPreference = 'Stop'
$env:PATH = "c:\Users\MSI PC\jarvis\.tools\node;" + $env:PATH
Set-Location 'c:\Users\MSI PC\jarvis\frontend'
Write-Host "Running npm install in frontend..."
& "c:\Users\MSI PC\jarvis\.tools\node\npm.cmd" install --no-audit --no-fund
