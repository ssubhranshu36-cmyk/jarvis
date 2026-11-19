$targetDir = 'C:\Users\MSI PC\.gradle\wrapper\dists\gradle-8.7-bin\bhs2wmbdwecv87pi65oeuq5iu'
$targetZip = Join-Path $targetDir 'gradle-8.7-bin.zip'
$partFile = Join-Path $targetDir 'gradle-8.7-bin.zip.part'
$lckFile = Join-Path $targetDir 'gradle-8.7-bin.zip.lck'

if (Test-Path $partFile) { Remove-Item $partFile -Force }
if (Test-Path $lckFile) { Remove-Item $lckFile -Force }

$url = 'https://github.com/gradle/gradle-distributions/releases/download/v8.7.0/gradle-8.7-bin.zip'
Write-Host "Downloading Gradle 8.7 from GitHub CDN to $targetZip ..."
curl.exe -L -o $targetZip $url
Get-Item $targetZip | Select-Object FullName, Length
