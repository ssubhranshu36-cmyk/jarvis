# JARVIS-BRAIN: Local AI Model Development & Training Environment

JARVIS-BRAIN is a standalone, local AI model development and training workstation engineered specifically for training custom transformer language models from scratch on local hardware.

## Core Architectural Principles & Strict Guarantees

1. **Zero External AI / Zero Cloud Dependencies**: No reliance on OpenAI, Anthropic, HuggingFace Hub, or cloud APIs. Everything runs locally on your laptop.
2. **Strictly Manual Data Management**: No automatic dataset downloads or synthetic filler datasets. You have complete control over raw, processed, and instructional data.
3. **100% Random Weight Initialization**: No pretrained foundation weights (GPT, LLaMA, Mistral, etc.) are downloaded or injected. Models are initialized purely from calibrated Gaussian random distributions.
4. **Zero Fabricated Metrics**: Real-time telemetry, loss curves, perplexity, and hardware throughput reflect authentic computations or display explicit `N/A` when inactive.
5. **Manual Training Control Only**: The training engine starts strictly in `IDLE` state and only trains when triggered explicitly by the user via the Dashboard or API.

---

## Directory Hierarchy

```text
JARVIS-BRAIN/
├── datasets/             # User-managed dataset repository (7 distinct categories)
│   ├── raw/              # Raw unprocessed source files (.json, .jsonl, .txt, .csv)
│   ├── processed/        # Tokenized and cleaned datasets ready for training
│   ├── pretraining/      # Large-scale general text corpora
│   ├── instruction/      # Prompt-response instruction pairs
│   ├── conversations/    # Multi-turn conversational dialogs
│   ├── programming/      # Code syntax and engineering datasets
│   └── evaluation/       # Held-out benchmark datasets for perplexity scoring
├── configs/              # Declarative YAML configurations
│   ├── model_config.yaml     # Transformer architectural parameters (RoPE, SwiGLU, GQA)
│   ├── training_config.yaml  # Optimization, learning rates, gradient accumulation
│   └── tokenizer_config.yaml # Vocabulary dimensions and special token definitions
├── model/                # PyTorch neural network implementation
│   ├── architecture.py   # Modern decoder-only transformer with RMSNorm, RoPE, SwiGLU, GQA
│   ├── initialization.py # Calibrated Gaussian random initialization & verification
│   └── model_loader.py   # Factory builder and state checkpoint serialization
├── tokenizer/            # Custom Byte-Pair Encoding (BPE) engine
│   ├── tokenizer_trainer.py # Local corpus vocabulary trainer
│   └── tokenizer_loader.py  # Runtime encoder, decoder, and special token tokenizer
├── training/             # Manual training execution framework
│   ├── optimizer.py          # AdamW with weight decay separation & cosine schedule
│   ├── checkpoint_manager.py # Atomic disk snapshots and metadata tracking
│   ├── training_controller.py# Thread-safe IDLE/RUNNING/PAUSED/STOPPED state machine
│   └── trainer.py            # Gradient step, loss calculation, backward propagation
├── evaluation/           # Model validation and testing
│   ├── metrics.py        # Cross-entropy, perplexity exp(loss), token accuracy
│   └── evaluator.py      # Benchmark dataset evaluator and sampling generator
├── backend/              # FastAPI local backend & WebSocket broadcaster
│   ├── api/router.py     # REST endpoints for all 8 studio modules
│   ├── database/db.py    # SQLite audit database for runs and checkpoints
│   ├── services/         # Modular business logic services
│   ├── websocket/        # Real-time telemetry streaming
│   └── main.py           # Application entry point (Port 8000)
├── dashboard/            # Professional Engineering React Dashboard (Port 5173)
├── checkpoints/          # Saved model weights (.pt files) and metadata
├── experiments/          # Experiment run records and parameter comparisons
├── logs/                 # Real-time console logs and training audit trails
├── scripts/              # Windows PowerShell startup and maintenance scripts
└── tests/                # Comprehensive unit test suite
```

---

## Quick Start Instructions

### 1. Prerequisites
- Python 3.10+ (Tested on Python 3.14 amd64)
- Node.js 18+ (Tested on Node.js v26.13.1)
- Windows PowerShell

### 2. Startup
Run the backend and dashboard using the provided PowerShell scripts in `scripts/`:

```powershell
# In PowerShell Terminal 1 (Backend on http://127.0.0.1:8000):
.\scripts\start_backend.ps1

# In PowerShell Terminal 2 (Dashboard on http://127.0.0.1:5173):
.\scripts\start_dashboard.ps1
```

### 3. Running Unit Tests
```powershell
.\scripts\run_tests.ps1
```
