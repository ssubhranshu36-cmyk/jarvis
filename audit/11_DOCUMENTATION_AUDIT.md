# 11 — Documentation Audit

## 1. Documentation Inventory & Verification Against Codebase

| Document | Path | Accuracy / Status | Specific Discrepancies Found |
| :--- | :--- | :--- | :--- |
| **Root README** | `README.md` | **CORRUPTED / OUTDATED** | Lines 1, 62, and 439 contain **unresolved Git merge conflict markers** (`<<<<<<< HEAD`, `=======`, `>>>>>>> 9587f1f...`). Completely omits `backend/`, `frontend/`, `JARVIS-BRAIN/`, `JARVIS_Backend/`, and `JARVIS_Desktop/`. Claims `JARVIS_Android` "does not include a Gradle wrapper" (line 277), contradicting `JARVIS_Android/gradlew` and `gradlew.bat` present in repo. |
| **JARVIS-BRAIN README** | `JARVIS-BRAIN/README.md` | **CONTRADICTORY** | Claims `training/trainer.py` executes training loops when triggered by Dashboard (`line 47`) and `evaluation/evaluator.py` calculates perplexity on evaluation sets (`line 52`), whereas `router.py` never invokes `JarvisTrainer` and returns hardcoded `loss=2.45`. Also documents `brain.db` as storing experiment metadata (`line 58`) when `brain.db` is completely unused. |
| **JARVIS-BRAIN Sub-READMEs** | `JARVIS-BRAIN/*/README.md` (8 files) | **PARTIALLY OUTDATED** | `configs/README.md` omits `model_config.yaml`'s 5.93B CPU memory hazard; `dashboard/README.md` claims Experiment Manager compares runs in SQLite `brain.db` (actually reads JSON files). |
| **Backend Dependency Docs** | `backend/`, `JARVIS_Backend/` | **MISSING** | Neither `backend/` nor `JARVIS_Backend/` has a `requirements.txt`, `pyproject.toml`, or setup guide explaining Python dependencies (`fastapi`, `uvicorn`, `python-dotenv`, `psutil`, `websockets`, `pydantic`). |
| **API Documentation** | REST/WS contracts | **MISSING** | No dedicated API contract document or Future Brain Adapter integration spec exists in `backend/` or `docs/` (despite Phase 10 requesting brain integration contract docs; `docs/` directory does not exist in root, even though `PROJECT_RULES.md:232` references `docs/`). |
| **Security & Testing Docs** | Repo-wide | **MISSING** | No `SECURITY.md`, threat model, or unified `TESTING.md` explaining how to run tests safely without launching desktop apps or mutating live DBs. |
| **GSD Rules & Guides** | `PROJECT_RULES.md`, `GSD-STYLE.md`, `.gemini/GEMINI.md`, `model_capabilities.yaml` | **COMPLETE (Process Docs)** | Validated by `scripts/validate-all.ps1`. Note `.gsd/` only contains `templates/` and `examples/` — no active `.gsd/SPEC.md`, `ROADMAP.md`, or `STATE.md` exists despite `PROJECT_RULES.md` requiring them. |

---

## 2. Key Contradictions Summary

1. **README vs Reality:** Root `README.md` describes an old Android + PySide6 repo state and renders broken merge conflict syntax on GitHub.
2. **Security Claims vs Reality:** `KnowledgeManagerView.jsx` and `ExecutionEngine` claim `"ZERO-TRUST SECURITY"` and `"STRICT ALLOWLIST"`, while `backend/app.py` still exposes `CommandExecutor` (`shell=True`), accepts client-supplied `confirmed=True`, and uses `CORS_ORIGINS=["*"]`.
3. **Data Integrity Claims vs Reality:** `JARVIS-BRAIN/README.md` and `evaluation/metrics.py` claim `"ZERO fabricated numbers"`, while `JARVIS-BRAIN/backend/api/router.py:210-217` hardcodes `loss = 2.45` and `token_accuracy_percent = 34.2`.
4. **Database Claims vs Reality:** `JARVIS-BRAIN` UI and README state `brain.db` tracks runs, while `brain.db` has 0 rows across all 4 tables.
