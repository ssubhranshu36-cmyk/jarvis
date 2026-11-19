$p = Start-Process -FilePath "C:\JARVIS\.venv\Scripts\python.exe" `
    -ArgumentList "-m uvicorn backend.app:app --host 127.0.0.1 --port 8000" `
    -WorkingDirectory "c:\Users\MSI PC\jarvis" -PassThru
Start-Sleep -Seconds 3
try {
    & "C:\JARVIS\.venv\Scripts\python.exe" "c:\Users\MSI PC\jarvis\backend\tests\test_api_integration.py"
} finally {
    if ($p -and -not $p.HasExited) {
        Stop-Process -Id $p.Id -Force
    }
}
