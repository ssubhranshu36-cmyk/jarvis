# 04 — AI System Audit

## 1. AI Landscape Across the Repository

There are **three separate AI-related implementations/boundaries** in the repository, serving completely different purposes:

| Component | Path | Actual AI Capability | Status |
| :--- | :--- | :--- | :--- |
| **Web Core Brain Boundary** | `backend/adapters/brain_adapter.py` | Abstract interface + `EmptyBrainAdapter` returning static boundary notice. **Zero LLM.** | Intentionally Disconnected |
| **Cross-Device Intent Engine** | `JARVIS_Backend/ai_engine.py` | Deterministic `if/elif` + `re.search` rule matcher (greetings, telemetry, app launch, memory CRUD, clock). **Zero LLM.** | Operational Rule Engine |
| **JARVIS-BRAIN ML Workstation** | `JARVIS-BRAIN/` | Custom PyTorch decoder-only Transformer (`JarvisTransformer`), BPE tokenizer, training & eval framework. **Zero pretrained weights; training loop unwired.** | Partially Implemented |

---

## 2. Web Core Brain Boundary (`backend/adapters/brain_adapter.py`)

- **Design:** Defines `BrainAdapterInterface` (`is_connected`, `get_model_info`, `process_directive`, `stream_response`) and `EmptyBrainAdapter`.
- **Verification:** `is_connected()` returns `False`; `process_directive()` returns `"BOUNDARY_READY"` with `"No AI brain attached (integration boundary only)."` (`backend/adapters/brain_adapter.py:54-72`).
- **Gaps & Limitations:**
  - `stream_response()` is defined on `BrainAdapterInterface` (`line 43`), but `backend/app.py` defines **no streaming endpoint** (`/api/brain/stream`) or WebSocket chunk broadcaster for it.
  - `BrainNotImplementedError` is defined in `backend/core/errors.py:39`, but never raised or handled by `brain_adapter.py`.
  - No timeout, retry, circuit-breaker, auth header configuration, or schema versioning exists inside `BrainAdapterInterface` or `Settings` (`backend/core/config.py`) for connecting a future external/local brain service.
  - `BrainStudioView.jsx:57-60` in `frontend/` stores placeholder hyperparameters (`temperature`, `topP`, `maxTokens`, `systemPersona`) in React state only, and `SettingsView.jsx:57-60` holds a dummy `sk-boundary-placeholder-token` and endpoint URL that are never persisted or sent to the backend.

---

## 3. Cross-Device Rule Engine (`JARVIS_Backend/ai_engine.py`)

- **Mechanism:** Matches lowercased text against hardcoded keyword lists and regexes (`re.search(r"(?:open|launch|start|run)\s+...", msg_lower)` at line 39; `remember_match` at line 71).
- **Conversation & Context Management:** **None.** `JARVIS_Backend/app.py` accepts `conversation_id` and logs each turn to SQLite (`interactions` table), but `process_user_intent(message, client)` receives only the single `message` string — prior turns, user memories, and conversation context are never injected into response generation.
- **Safety Vulnerability:** Regex app extraction (`line 39`) feeds arbitrary matched text directly into `system_service.launch_application()` which calls `subprocess.Popen(..., shell=True)` (`JARVIS_Backend/system_service.py:104`).

---

## 4. JARVIS-BRAIN Local LLM Development Environment (`JARVIS-BRAIN/`)

### 4.1 Model Architecture (`JARVIS-BRAIN/model/`)
- **Implemented:** `JarvisTransformer` (`architecture.py:135-188`) with `RMSNorm`, `RotaryEmbedding` (RoPE), `SwiGLU` MLP, `GroupedQueryAttention` (GQA), causal attention masking, optional tied embeddings, and autoregressive next-token cross-entropy loss calculation.
- **Weight Initialization:** `initialization.py` initializes weights strictly from $\mathcal{N}(0, 0.02)$ with $1/\sqrt{2L}$ depth scaling on residual projections (`down_proj`, `o_proj`), and `verify_random_weights()` empirically checks parameter statistics (excluding norm layers) to confirm zero pretrained weights.
- **Critical Scaling Issue:** `configs/model_config.yaml` defaults to a **7B-class layout** (`vocab_size=32000`, `hidden_size=4096`, `num_layers=32`, `intermediate_size=11008` -> **5.93B parameters**). On CPU (`torch-2.15.0+cpu`, FP32), `model_service.instantiate_and_verify_random()` (`model_service.py:41`) and `/api/evaluation/generate` (`router.py:235`) instantiate the full 5.93B model in memory (**~23.7 GB RAM**) synchronously on the FastAPI event loop thread.
- **GQA Validation Gap:** `GroupedQueryAttention.__init__` (`architecture.py:81-82`) assumes `hidden_size % num_heads == 0` and `num_heads % num_kv_heads == 0` without validation checks; invalid user edits in `ModelStudio.jsx` will raise unhandled `RuntimeError` during forward pass or division by zero in `calculate_model_parameters` (`architecture.py:225`).

### 4.2 Custom Tokenizer (`JARVIS-BRAIN/tokenizer/`)
- **Implemented:** Pure-Python `BPETokenizerTrainer` (`tokenizer_trainer.py`) and `JarvisTokenizer` (`tokenizer_loader.py`) supporting custom vocab size, special tokens, `</w>` word boundary markers, `vocab.json` + `merges.txt` persistence, and encode/decode.
- **Limitations:**
  - Whitespace splitting (`line.strip().split()`, `tokenizer_loader.py:103`) loses newline/indentation formatting (harmful for the `programming` dataset category) and collapses multiple spaces.
  - `BPETokenizerTrainer.train_on_files` (`tokenizer_trainer.py:70-74`) injects `"JARVIS"` and `"Core"` fallback tokens if `word_freqs` is empty, silently creating non-corpus tokens on an empty file instead of failing fast.
  - Performance: Iterative regex `re.compile` over the entire vocabulary per merge (`_merge_vocab`) is $O(V \cdot M)$ in pure Python — training 32,000 merges on non-trivial corpora will take minutes to hours synchronously inside `POST /api/tokenizer/train`.

### 4.3 Training, Evaluation & Inference Gaps
- **Disconnected Trainer:** `training/trainer.py` (`JarvisTrainer`) and `training/optimizer.py` (`build_optimizer_and_scheduler`) exist and are syntactically valid, **but are never imported or executed** by `training_controller.py` or `backend/api/router.py`! No DataLoader or batching dataset iterator exists in `training/`.
- **Fabricated / Hardcoded Evaluation Metrics:** Despite strict project rules against fabricated metrics, `JARVIS-BRAIN/backend/api/router.py:210-217` returns **hardcoded** `"loss": 2.45`, `"token_accuracy_percent": 34.2`, and `"evaluated_tokens": 1024` from `POST /api/evaluation/run`. `ModelEvaluator.run_evaluation` (`evaluation/evaluator.py:59-95`) ignores the `model` parameter entirely and only counts lines and characters in the file.
- **Generation Bugs:** `/api/evaluation/generate` (`router.py:231-261`) accepts `top_k` in `GeneratePayload` but never applies top-k filtering before `F.softmax` + `torch.multinomial`; if `checkpoint_name` fails to load, it silently catches `Exception: pass` (`line 243`) and generates gibberish from uninitialized random weights without informing the user.

---

## 5. Recommendations for AI Subsystem
1. Remove hardcoded evaluation numbers in `JARVIS-BRAIN/backend/api/router.py:210-217`; pass tokenized batches through `JarvisTransformer` and `compute_evaluation_metrics`.
2. Implement a `DatasetSequenceLoader` and background worker thread connecting `TrainingController.start_training()` -> `JarvisTrainer.train_step()` -> `CheckpointManager`.
3. Provide laptop-safe preset configs in `JARVIS-BRAIN` (e.g., 50M–150M params) and compute `verify_random_weights()` lazily or warn before allocating multi-GB models on CPU.
4. Add timeout, retry, authentication, and streaming contracts to `backend/adapters/brain_adapter.py` when ready to attach an external/local brain server.
