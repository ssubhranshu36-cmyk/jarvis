$ErrorActionPreference = 'Stop'
$toolsDir = 'c:\Users\MSI PC\jarvis\.tools'
$zipPath = Join-Path $toolsDir 'jdk17.zip'
$destDir = Join-Path $toolsDir 'jdk-17'
$tempDir = Join-Path $toolsDir 'jdk_temp'
$url = 'https://github.com/adoptium/temurin17-binaries/releases/download/jdk-17.0.21%2B9/OpenJDK17U-jdk_x64_windows_hotspot_17.0.21_9.zip'

if (Test-Path $destDir) {
    Write-Host "JDK 17 already exists at $destDir"
    & "$destDir\bin\java.exe" -version
    exit 0
}

Write-Host "Downloading Adoptium OpenJDK 17..."
curl.exe -L -o $zipPath $url

Write-Host "Extracting OpenJDK 17..."
if (Test-Path $tempDir) { Remove-Item $tempDir -Recurse -Force }
Expand-Archive -Path $zipPath -DestinationPath $tempDir -Force

$extractedFolder = Get-ChildItem $tempDir | Select-Object -First 1
Move-Item $extractedFolder.FullName $destDir -Force
Remove-Item $tempDir -Recurse -Force
Remove-Item $zipPath -Force

Write-Host "OpenJDK 17 Installed successfully at $destDir"
& "$destDir\bin\java.exe" -version
