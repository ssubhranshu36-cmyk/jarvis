

$ErrorActionPreference = 'Stop'
$toolsDir = 'c:\Users\MSI PC\jarvis\.tools'
$zipPath = Join-Path $toolsDir 'node20.zip'
$destDir = Join-Path $toolsDir 'node'
$tempDir = Join-Path $toolsDir 'node_temp'
$url = 'https://nodejs.org/dist/v20.18.0/node-v20.18.0-win-x64.zip'

if (Test-Path "$destDir\node.exe") {
    Write-Host "Node.js already exists at $destDir"
    & "$destDir\node.exe" -v
    & "$destDir\npm.cmd" -v
    exit 0
}

Write-Host "Downloading Node.js 20 LTS (29 MB)..."
curl.exe -L -o $zipPath $url

Write-Host "Extracting Node.js..."
if (Test-Path $tempDir) { Remove-Item $tempDir -Recurse -Force }
Expand-Archive -Path $zipPath -DestinationPath $tempDir -Force

$extractedFolder = Get-ChildItem $tempDir | Select-Object -First 1
Move-Item $extractedFolder.FullName $destDir -Force
Remove-Item $tempDir -Recurse -Force
Remove-Item $zipPath -Force

Write-Host "Node.js 20 LTS installed successfully at $destDir"
& "$destDir\node.exe" -v
& "$destDir\npm.cmd" -v
