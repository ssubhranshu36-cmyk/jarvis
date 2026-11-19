import threading
import subprocess
from datetime import datetime
from typing import Dict, Any, Optional
from backend.core.config import settings
from backend.core.logger import logger
from backend.core.errors import VoiceServiceError

class VoiceService:
    """
    Modular Voice Service for JARVIS.
    Controls Text-to-Speech (TTS) via Windows SAPI and tracks vocal matrix state.
    """
    def __init__(self):
        self.is_speaking = False
        self.current_state = "STANDBY"
        self.rate = settings.VOICE_RATE
        self.volume = settings.VOICE_VOLUME

    def speak(self, text: str, rate: Optional[int] = None, volume: Optional[int] = None) -> Dict[str, Any]:
        """
        Synthesize speech asynchronously using native Windows SAPI without blocking the event loop.
        """
        if not text or not text.strip():
            raise VoiceServiceError("Speech text cannot be empty.")

        used_rate = rate or self.rate
        used_volume = volume or self.volume

        def _worker():
            try:
                self.is_speaking = True
                self.current_state = "SPEAKING"
                logger.info(f"Vocal synthesis started: '{text[:40]}...'")

                # Escape for PowerShell
                sanitized = text.replace("'", "''").replace('"', '\"').replace("\n", " ")
                # Calculate SAPI rate (-10 to 10) from percentage (approx: 175 wpm -> Rate 1)
                sapi_rate = max(-5, min(5, int((used_rate - 150) / 25)))
                
                ps_cmd = (
                    f"Add-Type -AssemblyName System.Speech; "
                    f"$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
                    f"$synth.Rate = {sapi_rate}; "
                    f"$synth.Volume = {used_volume}; "
                    f"$synth.Speak('{sanitized}')"
                )
                
                subprocess.run(
                    ["powershell", "-NoProfile", "-Command", ps_cmd],
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL
                )
            except Exception as e:
                logger.error(f"Voice synthesis error: {e}")
            finally:
                self.is_speaking = False
                self.current_state = "STANDBY"

        thread = threading.Thread(target=_worker, daemon=True)
        thread.start()

        return {
            "status": "QUEUED",
            "text": text,
            "rate": used_rate,
            "volume": used_volume,
            "timestamp": datetime.utcnow().isoformat() + "Z"
        }

    def get_status(self) -> Dict[str, Any]:
        return {
            "is_speaking": self.is_speaking,
            "state": self.current_state,
            "rate": self.rate,
            "volume": self.volume,
            "engine": "Windows SAPI 5.4 / System.Speech"
        }

voice_service = VoiceService()
