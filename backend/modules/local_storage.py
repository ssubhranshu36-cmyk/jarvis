import sqlite3
import os
from datetime import datetime
from typing import Dict, Any, List, Optional
from backend.core.config import settings
from backend.core.logger import logger
from backend.core.errors import StorageError

class LocalStorage:
    """
    Modular Local Storage Service for JARVIS.
    Provides SQLite persistent storage for settings, key-value data, and command history.
    """
    def __init__(self, db_path: Optional[str] = None):
        self.db_path = db_path or settings.STORAGE_DB_PATH
        self._init_database()

    def _get_connection(self):
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_database(self):
        try:
            # Ensure parent folder exists
            os.makedirs(os.path.dirname(os.path.abspath(self.db_path)), exist_ok=True)
            conn = self._get_connection()
            cursor = conn.cursor()

            # Key-Value Storage
            cursor.execute("""
            CREATE TABLE IF NOT EXISTS kv_store (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """)

            # Command Logs
            cursor.execute("""
            CREATE TABLE IF NOT EXISTS command_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                command TEXT NOT NULL,
                success INTEGER NOT NULL,
                details TEXT
            )
            """)

            # Global Settings
            cursor.execute("""
            CREATE TABLE IF NOT EXISTS system_settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            )
            """)

            # Phase 8: Execution Engine Audit Trail
            cursor.execute("""
            CREATE TABLE IF NOT EXISTS execution_audit_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                action TEXT NOT NULL,
                target TEXT NOT NULL,
                success INTEGER NOT NULL,
                requires_confirmation INTEGER NOT NULL DEFAULT 0,
                confirmed INTEGER NOT NULL DEFAULT 0,
                execution_time_ms REAL NOT NULL DEFAULT 0.0,
                details TEXT,
                client TEXT DEFAULT 'local'
            )
            """)

            conn.commit()
            conn.close()
            logger.info(f"Local storage database initialized at {self.db_path}")
        except Exception as e:
            logger.error(f"Failed to initialize local storage DB: {e}")
            raise StorageError(f"Database initialization failed: {str(e)}")

    def set(self, key: str, value: str) -> Dict[str, Any]:
        try:
            conn = self._get_connection()
            cursor = conn.cursor()
            now = datetime.utcnow().isoformat() + "Z"
            cursor.execute("""
            INSERT INTO kv_store (key, value, updated_at) VALUES (?, ?, ?)
            ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
            """, (key, value, now))
            conn.commit()
            conn.close()
            return {"key": key, "value": value, "updated_at": now}
        except Exception as e:
            raise StorageError(f"Failed to store key '{key}': {str(e)}")

    def get(self, key: str) -> Optional[Dict[str, Any]]:
        try:
            conn = self._get_connection()
            cursor = conn.cursor()
            cursor.execute("SELECT key, value, updated_at FROM kv_store WHERE key = ?", (key,))
            row = cursor.fetchone()
            conn.close()
            if row:
                return dict(row)
            return None
        except Exception as e:
            raise StorageError(f"Failed to retrieve key '{key}': {str(e)}")

    def list_all(self) -> Dict[str, Any]:
        try:
            conn = self._get_connection()
            cursor = conn.cursor()
            cursor.execute("SELECT key, value, updated_at FROM kv_store ORDER BY updated_at DESC")
            rows = cursor.fetchall()
            conn.close()
            return {r["key"]: {"value": r["value"], "updated_at": r["updated_at"]} for r in rows}
        except Exception as e:
            raise StorageError(f"Failed to list stored items: {str(e)}")

    def delete(self, key: str) -> bool:
        try:
            conn = self._get_connection()
            cursor = conn.cursor()
            cursor.execute("DELETE FROM kv_store WHERE key = ?", (key,))
            changed = cursor.rowcount > 0
            conn.commit()
            conn.close()
            return changed
        except Exception as e:
            raise StorageError(f"Failed to delete key '{key}': {str(e)}")

    def log_command(self, command: str, success: bool, details: Optional[str] = None):
        try:
            conn = self._get_connection()
            cursor = conn.cursor()
            now = datetime.utcnow().isoformat() + "Z"
            cursor.execute("""
            INSERT INTO command_history (timestamp, command, success, details)
            VALUES (?, ?, ?, ?)
            """, (now, command, 1 if success else 0, details or ""))
            conn.commit()
            conn.close()
        except Exception as e:
            logger.error(f"Failed to log command history: {e}")

    def get_command_history(self, limit: int = 50) -> List[Dict[str, Any]]:
        try:
            conn = self._get_connection()
            cursor = conn.cursor()
            cursor.execute("""
            SELECT id, timestamp, command, success, details
            FROM command_history
            ORDER BY id DESC LIMIT ?
            """, (limit,))
            rows = cursor.fetchall()
            conn.close()
            return [dict(r) for r in rows]
        except Exception as e:
            raise StorageError(f"Failed to fetch command history: {str(e)}")

    def log_execution(
        self,
        action: str,
        target: str,
        success: bool,
        requires_confirmation: bool = False,
        confirmed: bool = False,
        execution_time_ms: float = 0.0,
        details: Optional[str] = None,
        client: str = "local"
    ):
        try:
            conn = self._get_connection()
            cursor = conn.cursor()
            now = datetime.utcnow().isoformat() + "Z"
            cursor.execute("""
            INSERT INTO execution_audit_log (
                timestamp, action, target, success, requires_confirmation, confirmed, execution_time_ms, details, client
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                now,
                action,
                target,
                1 if success else 0,
                1 if requires_confirmation else 0,
                1 if confirmed else 0,
                execution_time_ms,
                details or "",
                client
            ))
            conn.commit()
            conn.close()
        except Exception as e:
            logger.error(f"Failed to log execution audit: {e}")

    def get_execution_audit(self, limit: int = 50, action: Optional[str] = None) -> List[Dict[str, Any]]:
        try:
            conn = self._get_connection()
            cursor = conn.cursor()
            if action:
                cursor.execute("""
                SELECT id, timestamp, action, target, success, requires_confirmation, confirmed, execution_time_ms, details, client
                FROM execution_audit_log
                WHERE action = ?
                ORDER BY id DESC LIMIT ?
                """, (action, limit))
            else:
                cursor.execute("""
                SELECT id, timestamp, action, target, success, requires_confirmation, confirmed, execution_time_ms, details, client
                FROM execution_audit_log
                ORDER BY id DESC LIMIT ?
                """, (limit,))
            rows = cursor.fetchall()
            conn.close()
            return [dict(r) for r in rows]
        except Exception as e:
            raise StorageError(f"Failed to fetch execution audit log: {str(e)}")

local_storage = LocalStorage()
