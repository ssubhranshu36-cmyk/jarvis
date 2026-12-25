import threading
import subprocess
from datetime import datetime
from typing import Dict, Any, Optional
from backend.core.config import settings
from backend.core.logger import logger
from backend.core.errors import VoiceServiceError
from backend.speech.intelligence import SpeechIntelligencePipeline

class VoiceService:
    """
    Modular Voice Service for JARVIS.
    Controls Text-to-Speech (TTS) via Windows SAPI, tracks vocal matrix state,
    and connects the modular Speech Intelligence / KWS pipeline.
    """
    def __init__(self):
        self.is_speaking = False
        self.current_state = "STANDBY"
        self.rate = settings.VOICE_RATE
        self.volume = settings.VOICE_VOLUME
        self.intelligence: Optional[SpeechIntelligencePipeline] = None
        self.intelligence_error: Optional[str] = None
        try:
            self.intelligence = SpeechIntelligencePipeline(
                checkpoint_path=settings.SPEECH_KWS_CHECKPOINT
            )
        except Exception as exc:
            self.intelligence_error = str(exc)
            logger.error(f"Speech intelligence initialization degraded: {exc}")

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
        caps = (
            self.intelligence.get_capabilities()
            if self.intelligence is not None
            else {"error": self.intelligence_error, "kws_model_loaded": False}
        )
        return {
            "is_speaking": self.is_speaking,
            "state": self.current_state,
            "rate": self.rate,
            "volume": self.volume,
            "engine": "Windows SAPI 5.4 / System.Speech",
            "speech_intelligence_status": "ONLINE" if self.intelligence is not None else "DEGRADED",
            "speech_intelligence_error": self.intelligence_error,
            "speech_intelligence": caps,
        }

    def analyze_transcript(self, transcript: str, language: str = "en-US") -> Dict[str, Any]:
        """Routes a recognized client transcript through wake-word and intent analysis."""
        if self.intelligence is None:
            raise VoiceServiceError(
                f"Speech intelligence unavailable: {self.intelligence_error or 'not initialized'}"
            )
        return self.intelligence.process_transcript(transcript, language=language)

    def analyze_audio_command(self, wav_bytes: bytes, language: str = "en-US") -> Dict[str, Any]:
        """Analyzes 16 kHz WAV audio for English keyword spotting or multilingual STT routing."""
        if self.intelligence is None:
            raise VoiceServiceError(
                f"Speech intelligence unavailable: {self.intelligence_error or 'not initialized'}"
            )
        return self.intelligence.process_audio_command(wav_bytes, language=language)

voice_service = VoiceService()
