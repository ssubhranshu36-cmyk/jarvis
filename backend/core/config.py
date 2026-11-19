import os
import json
from pathlib import Path
from dotenv import load_dotenv

# Base Directory
BASE_DIR = Path(__file__).resolve().parent.parent

# Load .env file
ENV_PATH = BASE_DIR / ".env"
load_dotenv(dotenv_path=ENV_PATH)

class Settings:
    JARVIS_ENV: str = os.getenv("JARVIS_ENV", "development")
    HOST: str = os.getenv("HOST", "127.0.0.1")
    PORT: int = int(os.getenv("PORT", "8000"))
    FRONTEND_PORT: int = int(os.getenv("FRONTEND_PORT", "5173"))
    LOG_LEVEL: str = os.getenv("LOG_LEVEL", "INFO")
    
    STORAGE_DB_PATH: str = os.getenv(
        "STORAGE_DB_PATH",
        str(BASE_DIR / "jarvis_storage.db")
    )
    
    VOICE_RATE: int = int(os.getenv("VOICE_RATE", "175"))
    VOICE_VOLUME: int = int(os.getenv("VOICE_VOLUME", "100"))
    ENABLE_SYSTEM_EXECUTION: bool = os.getenv("ENABLE_SYSTEM_EXECUTION", "true").lower() == "true"
    
    @property
    def CORS_ORIGINS(self):
        raw = os.getenv("CORS_ORIGINS", '["*"]')
        try:
            return json.loads(raw)
        except Exception:
            return ["*"]

settings = Settings()
