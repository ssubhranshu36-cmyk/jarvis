$p = Start-Process -FilePath "C:\JARVIS\.venv\Scripts\python.exe" -ArgumentList "-m uvicorn app:app --port 8000" -WorkingDirectory "c:\Users\MSI PC\jarvis\JARVIS_Backend" -PassThru
Start-Sleep -Seconds 3
try {
    & "C:\JARVIS\.venv\Scripts\python.exe" "c:\Users\MSI PC\jarvis\JARVIS_Backend\test_cross_device.py"
} finally {
    if ($p -and -not $p.HasExited) {
        Stop-Process -Id $p.Id -Force
    }
}
