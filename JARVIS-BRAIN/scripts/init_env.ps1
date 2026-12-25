# JARVIS-BRAIN Environment Verification & Initialization Script

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " [JARVIS-BRAIN] Initializing & Verifying Environment      " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

$BrainDir = Split-Path -Parent $PSScriptRoot
Set-Location -Path $BrainDir

Write-Host "Checking Python dependencies..." -ForegroundColor Yellow
python -c "import torch, fastapi, uvicorn, pydantic, yaml, psutil, websockets; print('✓ All Python packages verified. PyTorch version:', torch.__version__)"

# Check CUDA availability
python -c "import torch; print('CUDA Available:', torch.cuda.is_available()); print('Device Name:', torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'CPU (Local fallback)')"

Write-Host "`nChecking required directories..." -ForegroundColor Yellow
$Dirs = @(
    "datasets/raw",
    "datasets/processed",
    "datasets/pretraining",
    "datasets/instruction",
    "datasets/conversations",
    "datasets/programming",
    "datasets/evaluation",
    "configs",
    "model",
    "tokenizer",
    "training",
    "evaluation",
    "backend",
    "dashboard",
    "checkpoints",
    "experiments",
    "logs"
)

foreach ($d in $Dirs) {
    if (Test-Path $d) {
        Write-Host " [OK] $d" -ForegroundColor Green
    } else {
        New-Item -ItemType Directory -Force -Path $d | Out-Null
        Write-Host " [CREATED] $d" -ForegroundColor Cyan
    }
}

Write-Host "`n✓ JARVIS-BRAIN environment initialized successfully!" -ForegroundColor Green
