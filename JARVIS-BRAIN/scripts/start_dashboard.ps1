# JARVIS-BRAIN Dashboard Startup Script
# Host: 127.0.0.1, Port: 5173

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " [JARVIS-BRAIN] Launching Engineering Research Dashboard  " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

$BrainDir = Split-Path -Parent $PSScriptRoot
$DashboardDir = Join-Path -Path $BrainDir -ChildPath "dashboard"
Set-Location -Path $DashboardDir

# Check node_modules
if (-not (Test-Path -Path (Join-Path -Path $DashboardDir -ChildPath "node_modules"))) {
    Write-Host "Node modules not found. Running npm install..." -ForegroundColor Yellow
    npm install
}

Write-Host "Starting Vite development server on http://127.0.0.1:5173..." -ForegroundColor Green
npm run dev
