$ErrorActionPreference = 'Stop'
$nodeDir = 'c:\Users\MSI PC\jarvis\.tools\node'
$viteBin = 'c:\Users\MSI PC\jarvis\frontend\node_modules\vite\bin\vite.js'
Set-Location 'c:\Users\MSI PC\jarvis\frontend'

Write-Host "Starting Vite preview directly on 127.0.0.1:5173..."
$proc = Start-Process -FilePath "$nodeDir\node.exe" -ArgumentList "`"$viteBin`" preview --host 127.0.0.1 --port 5173" -PassThru -NoNewWindow
Start-Sleep -Seconds 4

try {
    Write-Host "Probing http://127.0.0.1:5173/..."
    $response = Invoke-WebRequest -Uri "http://127.0.0.1:5173/" -UseBasicParsing -TimeoutSec 5
    Write-Host "HTTP Status: $($response.StatusCode)"
    if ($response.StatusCode -eq 200 -and $response.Content -match "J.A.R.V.I.S.") {
        Write-Host "SUCCESS: Frontend is healthy and serving Stitch HUD interface."
    } else {
        throw "Unexpected response content or status code."
    }
} finally {
    Write-Host "Stopping Vite preview..."
    Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
    Get-Process -Name "node" -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "*\.tools\node\*" } | Stop-Process -Force -ErrorAction SilentlyContinue
}
