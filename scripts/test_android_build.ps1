$ErrorActionPreference = 'Stop'
$env:JAVA_HOME = 'c:\Users\MSI PC\jarvis\.tools\jdk-17'
$env:PATH = "$env:JAVA_HOME\bin;" + $env:PATH

Set-Location 'c:\Users\MSI PC\jarvis\JARVIS_Android'
Write-Host "Verifying Android Gradle compileDebugKotlin..."
.\gradlew.bat compileDebugKotlin --no-daemon
