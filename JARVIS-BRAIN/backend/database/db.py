"""
JARVIS-BRAIN: Local SQLite Database & Schema Manager
Manages experiments, runs, checkpoints, and dataset records locally.
"""

import sqlite3
from pathlib import Path
from typing import Dict, Any, List, Optional
from datetime import datetime

DB_PATH = Path(__file__).resolve().parent.parent.parent / "brain.db"

class DatabaseManager:
    def __init__(self, db_path: Optional[Path] = None):
        self.db_path = Path(db_path) if db_path else DB_PATH
        self.init_database()

    def get_connection(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def init_database(self):
        """Initializes tables for experiments, runs, checkpoints, and datasets."""
        with self.get_connection() as conn:
            cursor = conn.cursor()

            # Experiments table
            cursor.execute("""
            CREATE TABLE IF NOT EXISTS experiments (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                config_json TEXT,
                status TEXT DEFAULT 'INITIALIZED',
                created_at TEXT,
                finished_at TEXT,
                metrics_summary TEXT
            )
            """)

            # Training runs table
            cursor.execute("""
            CREATE TABLE IF NOT EXISTS training_runs (
                id TEXT PRIMARY KEY,
                experiment_id TEXT,
                status TEXT DEFAULT 'IDLE',
                current_step INTEGER DEFAULT 0,
                total_steps INTEGER DEFAULT 0,
                current_epoch INTEGER DEFAULT 0,
                total_epochs INTEGER DEFAULT 0,
                loss REAL,
                learning_rate REAL,
                started_at TEXT,
                stopped_at TEXT,
                FOREIGN KEY (experiment_id) REFERENCES experiments(id)
            )
            """)

            # Checkpoints table
            cursor.execute("""
            CREATE TABLE IF NOT EXISTS checkpoints (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                step INTEGER,
                epoch INTEGER,
                path TEXT,
                size_bytes INTEGER,
                loss REAL,
                created_at TEXT,
                metadata_json TEXT
            )
            """)

            # Evaluations table
            cursor.execute("""
            CREATE TABLE IF NOT EXISTS evaluations (
                id TEXT PRIMARY KEY,
                benchmark_name TEXT,
                dataset_path TEXT,
                checkpoint_path TEXT,
                metrics_json TEXT,
                created_at TEXT
            )
            """)

            conn.commit()

db_manager = DatabaseManager()
