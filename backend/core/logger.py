import os
import sys
import logging
from logging.handlers import RotatingFileHandler
from datetime import datetime
from collections import deque
from backend.core.config import settings, BASE_DIR

LOGS_DIR = BASE_DIR / "logs"
LOGS_DIR.mkdir(parents=True, exist_ok=True)
LOG_FILE = LOGS_DIR / "jarvis.log"

# Circular buffer for recent diagnostics logs in memory
recent_diagnostics_logs = deque(maxlen=200)

class DiagnosticsLogHandler(logging.Handler):
    def emit(self, record):
        try:
            log_entry = {
                "timestamp": datetime.utcnow().isoformat() + "Z",
                "level": record.levelname,
                "module": record.module,
                "message": self.format(record)
            }
            recent_diagnostics_logs.append(log_entry)
        except Exception:
            pass

def setup_logger(name: str = "JARVIS") -> logging.Logger:
    logger = logging.getLogger(name)
    level = getattr(logging, settings.LOG_LEVEL.upper(), logging.INFO)
    logger.setLevel(level)

    if not logger.handlers:
        formatter = logging.Formatter(
            fmt="%(asctime)s [%(levelname)s] [%(name)s.%(module)s]: %(message)s",
            datefmt="%Y-%m-%d %H:%M:%S"
        )

        # 1. Console Stream Handler
        console_handler = logging.StreamHandler(sys.stdout)
        console_handler.setFormatter(formatter)
        logger.addHandler(console_handler)

        # 2. Rotating File Handler (max 5 MB, keep 3 backups)
        file_handler = RotatingFileHandler(
            LOG_FILE, maxBytes=5 * 1024 * 1024, backupCount=3, encoding="utf-8"
        )
        file_handler.setFormatter(formatter)
        logger.addHandler(file_handler)

        # 3. In-memory Diagnostics Handler
        diag_handler = DiagnosticsLogHandler()
        diag_handler.setFormatter(formatter)
        logger.addHandler(diag_handler)

    return logger

logger = setup_logger()

def get_diagnostics_logs():
    return list(recent_diagnostics_logs)
