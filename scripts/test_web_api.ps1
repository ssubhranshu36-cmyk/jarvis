$p = Start-Process -FilePath "C:\JARVIS\.venv\Scripts\python.exe" `
    -ArgumentList "-m uvicorn backend.app:app --host 127.0.0.1 --port 8000" `
    -WorkingDirectory "c:\Users\MSI PC\jarvis" -PassThru

# Wait up to 10 seconds for backend to start listening on port 8000
$portReady = $false
for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Milliseconds 500
    try {
        $tcp = New-Object System.Net.Sockets.TcpClient
        $tcp.Connect("127.0.0.1", 8000)
        $portReady = $true
        $tcp.Close()
        break
    } catch {}
}

if (-not $portReady) {
    Write-Warning "Backend failed to bind to 127.0.0.1:8000 in 10s."
}

try {
    & "C:\JARVIS\.venv\Scripts\python.exe" "c:\Users\MSI PC\jarvis\backend\tests\test_api_integration.py"
} finally {
    if ($p -and -not $p.HasExited) {
        Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue
    }
}
