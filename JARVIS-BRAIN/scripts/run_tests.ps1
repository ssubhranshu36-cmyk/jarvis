# JARVIS-BRAIN Comprehensive Unit Test Runner

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " [JARVIS-BRAIN] Running Automated Test Suite              " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

$BrainDir = Split-Path -Parent $PSScriptRoot
Set-Location -Path $BrainDir

python -m unittest discover -s tests -p "test_*.py" -v
$TestExit = $LASTEXITCODE

if ($TestExit -eq 0) {
    Write-Host "`n✓ ALL TESTS PASSED SUCCESSFULLY!" -ForegroundColor Green
} else {
    Write-Host "`n✗ SOME TESTS FAILED (Exit Code: $TestExit)" -ForegroundColor Red
}

exit $TestExit
