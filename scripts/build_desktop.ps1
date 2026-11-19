$ErrorActionPreference = 'Stop'
$env:JAVA_HOME = 'c:\Users\MSI PC\jarvis\.tools\jdk-17'
$env:PATH = "$env:JAVA_HOME\bin;" + $env:PATH

Set-Location 'c:\Users\MSI PC\jarvis\JARVIS_Desktop'
Write-Host "Running Gradle compileKotlinJvm with JAVA_HOME=$env:JAVA_HOME ..."
.\gradlew.bat compileKotlinJvm --no-daemon --stacktrace
