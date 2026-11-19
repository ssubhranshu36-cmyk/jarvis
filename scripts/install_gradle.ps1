$ErrorActionPreference = 'Stop'
$toolsDir = 'c:\Users\MSI PC\jarvis\.tools'
$zipPath = Join-Path $toolsDir 'gradle-8.7-bin.zip'
$destDir = Join-Path $toolsDir 'gradle-8.7'
$tempDir = Join-Path $toolsDir 'gradle_temp'
$url = 'https://services.gradle.org/distributions/gradle-8.7-bin.zip'

if (Test-Path "$destDir\bin\gradle.bat") {
    Write-Host "Gradle already exists at $destDir"
    exit 0
}

Write-Host "Downloading Gradle 8.7..."
curl.exe -L -o $zipPath $url

Write-Host "Extracting Gradle 8.7..."
if (Test-Path $tempDir) { Remove-Item $tempDir -Recurse -Force }
Expand-Archive -Path $zipPath -DestinationPath $tempDir -Force

$extractedFolder = Get-ChildItem $tempDir | Select-Object -First 1
Move-Item $extractedFolder.FullName $destDir -Force
Remove-Item $tempDir -Recurse -Force
Remove-Item $zipPath -Force

Write-Host "Gradle 8.7 Installed successfully at $destDir"
