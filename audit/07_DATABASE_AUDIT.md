# 07 — Database & Data Management Audit

## 1. Database Inventory (Empirically Inspected Read-Only)

| Database | Engine | File Size / State | Tables & Observed Row Counts |
| :--- | :--- | :--- | :--- |
| `backend/jarvis_storage.db` | SQLite 3 | Active (40 KB) | `kv_store` (1), `command_history` (23), `system_settings` (0), `execution_audit_log` (48) |
| `JARVIS-BRAIN/brain.db` | SQLite 3 | Initialized, **Unused** | `experiments` (0), `training_runs` (0), `checkpoints` (0), `evaluations` (0) |
| `JARVIS_Backend/jarvis_memory.db` | SQLite 3 | Active | `users` (1), `devices` (4), `interactions` (8), `memories` (5), `settings` (8) |

---

## 2. Schema, Models & Relationships

### 2.1 `backend/modules/local_storage.py` (`jarvis_storage.db`)
- **Tables:**
  - `kv_store(key PRIMARY KEY, value, updated_at)`
  - `command_history(id AUTOINCREMENT, timestamp, command, success, details)`
  - `system_settings(key PRIMARY KEY, value)` — **Created on init, completely unused** (no getters/setters in `LocalStorage` or `backend/app.py`).
  - `execution_audit_log(id AUTOINCREMENT, timestamp, action, target, success, requires_confirmation, confirmed, execution_time_ms, details, client)`
- **Gaps:** No indexes on `timestamp` or `action` for `execution_audit_log` / `command_history`; no foreign keys or schema version table.

### 2.2 `JARVIS-BRAIN/backend/database/db.py` (`brain.db`)
- **Tables:** `experiments`, `training_runs` (with `FOREIGN KEY (experiment_id) REFERENCES experiments(id)`), `checkpoints`, `evaluations`.
- **Critical Gap:** **Zero CRUD usage.** `DatabaseManager` initializes `brain.db` at module import, but `ExperimentService`, `CheckpointManager`, `TrainingController`, and `ModelEvaluator` store metadata exclusively in flat JSON files (`experiments/*/run_config.json`, `checkpoints/*/checkpoint_meta.json`, `evaluation/results/*.json`) and never write to or query `brain.db`! Notice `ExperimentManager.jsx` (`line 36`) explicitly displays `"DATABASE: brain.db (LOCAL SQLITE)"` in its UI header, misrepresenting disk-only JSON scanning as SQLite persistence.

### 2.3 `JARVIS_Backend/database.py` (`jarvis_memory.db`)
- **Tables:** `users`, `devices` (`FOREIGN KEY(user_id)`), `interactions`, `memories`, `settings`.
- **Constraint & Integrity Issues:**
  - `PRAGMA foreign_keys = ON` is **never executed** on connections (`get_connection()`, line 10), so `FOREIGN KEY(user_id)` in `devices` is unenforced by SQLite.
  - `interactions.device_id` has no `FOREIGN KEY` constraint; `log_interaction` works around this by calling `register_device()` with a **nested second SQLite connection** (`line 177`) while the outer `conn = get_connection()` is still open! Under concurrent requests, opening nested connections without WAL mode risks `sqlite3.OperationalError: database is locked`.
  - `users.auth_token` stores plaintext token `'JARVIS-MK7-SECURE-KEY-2026'` instead of a cryptographic hash.

---

## 3. Connection Handling, Concurrency & Migrations

- **No Connection Pooling / WAL Mode / Context Cleanup on Errors:**
  - In `backend/modules/local_storage.py` and `JARVIS_Backend/database.py`, every CRUD method opens a fresh `sqlite3.connect(...)` and closes it manually at the end without `try ... finally: conn.close()` or `with conn:`! If `cursor.execute()` raises an exception (e.g., disk full or lock timeout), the connection leaks until GC, and `JARVIS_Backend` uses default rollback journal mode (`DELETE`), causing lock contention between concurrent `sync` / `heartbeat` / `chat` calls.
  - In `JARVIS-BRAIN/backend/database/db.py:25`, `with self.get_connection() as conn:` only commits/rolls back transactions — in Python `sqlite3`, `with conn:` does **NOT** close the connection!
- **Schema Migrations:** **NOT IMPLEMENTED.** All three backends rely solely on `CREATE TABLE IF NOT EXISTS`. Any column additions or schema evolution on existing `.db` files will silently fail to migrate existing tables without manual deletion.

---

## 4. CRUD Validation, Consistency, Backup & Retention

- **Input Validation:** `backend/app.py` accepts unbounded `key` and `value` sizes in `StorageSetRequest` (`POST /api/storage`) and `JARVIS_Backend` allows `DELETE /api/memory` with no `key` query parameter to **wipe the entire `memories` table without confirmation** (`JARVIS_Backend/app.py:350-352`).
- **Backup & Recovery:** **NOT IMPLEMENTED.** Zero automated SQLite `.backup()` hooks, export endpoints, or point-in-time snapshots exist.
- **Data Retention:** **NOT IMPLEMENTED.** `command_history`, `execution_audit_log`, `interactions`, and `backend/logs/jarvis.log` grow unboundedly (aside from 5MBx3 rotation on `jarvis.log`).
- **Local Data Protection:** All 3 SQLite files reside unencrypted on disk; `jarvis_memory.db` holds plaintext token and interaction transcripts, and `jarvis_storage.db` holds executed target paths.
