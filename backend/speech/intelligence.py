"""
JARVIS Modular Voice Intelligence Architecture.

Pipeline stages:
1. VoiceActivityDetector (VAD) -> detects silence vs active speech
2. WakeWordDetector -> checks wake phrase or trained wake-word trigger
3. KeywordSpotter -> English Speech Commands classification (known vs _unknown_ vs _silence_)
4. SpeechToTextProvider & MultilingualSpeechRouter -> separates English KWS from
   multilingual STT (e.g., Odia, Hindi, etc.) for future Whisper/Indic/WebSpeech backends
5. IntentClassifier -> maps recognized phrases/keywords to safe structured JARVIS intents
6. SpeechIntelligencePipeline -> unified orchestrator connected cleanly to VoiceService
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import torch
import torch.nn.functional as F

from backend.core.logger import logger
from backend.speech.audio_utils import (
    decode_wav_bytes,
    preprocess_waveform,
    resample_linear,
)
from backend.speech.constants import (
    SILENCE,
    TARGET_NUM_SAMPLES,
    TARGET_SAMPLE_RATE,
    UNKNOWN_LABEL,
    WORDS,
)
from backend.speech.features import LogMelExtractor, compute_rms_db
from backend.speech.models.kws_cnn import build_kws_model


@dataclass
class VADResult:
    is_speech: bool
    is_silence: bool
    rms_db: float
    zero_crossing_rate: float


@dataclass
class KeywordPrediction:
    label: str
    confidence: float
    is_known_command: bool
    is_unknown: bool
    is_silence: bool
    model_loaded: bool
    language: str = "en"
    scores: Dict[str, float] = field(default_factory=dict)


class VoiceActivityDetector:
    """Energy + zero-crossing rate VAD calibrated for 16 kHz normalized audio."""

    def __init__(self, silence_db_threshold: float = -42.0):
        self.silence_db_threshold = silence_db_threshold

    def analyze(self, waveform: np.ndarray) -> VADResult:
        if waveform.size == 0:
            return VADResult(is_speech=False, is_silence=True, rms_db=-100.0, zero_crossing_rate=0.0)

        rms_db = compute_rms_db(waveform)
        signs = np.signbit(waveform)
        zcr = float(np.mean(signs[1:] != signs[:-1])) if waveform.size > 1 else 0.0
        is_silence = rms_db < self.silence_db_threshold
        return VADResult(
            is_speech=not is_silence,
            is_silence=is_silence,
            rms_db=round(rms_db, 2),
            zero_crossing_rate=round(zcr, 4),
        )


class WakeWordDetector(ABC):
    """Interface for wake-word detection (e.g., 'jarvis', 'hey jarvis')."""

    @abstractmethod
    def detect(self, transcript: Optional[str] = None, waveform: Optional[np.ndarray] = None) -> Dict[str, Any]:
        pass


class PhraseWakeWordDetector(WakeWordDetector):
    """Lightweight wake-word matcher operating on transcripts or future streaming KWS."""

    def __init__(self, wake_words: Tuple[str, ...] = ("hey jarvis", "jarvis")):
        self.wake_words = tuple(sorted((w.lower() for w in wake_words), key=len, reverse=True))

    def detect(self, transcript: Optional[str] = None, waveform: Optional[np.ndarray] = None) -> Dict[str, Any]:
        text = (transcript or "").strip().lower()
        matched = next((w for w in self.wake_words if w in text), None)
        return {
            "detected": matched is not None,
            "wake_word": matched,
            "mode": "transcript_match" if transcript else "standby",
        }


class KeywordSpotter:
    """
    English spoken command spotter backed by a replaceable Speech Commands model.
    Distinguishes:
      - Core known commands (`WORDS`: yes, no, up, down, left, right, on, off, stop, go)
      - Unknown words (`_unknown_`)
      - Silence / background noise (`_silence_`)

    NOTE: Trained strictly on English Speech Commands (`language='en'`).
    Does NOT perform Odia, Hindi, or multilingual STT.
    """

    def __init__(
        self,
        checkpoint_path: Optional[Path | str] = None,
        confidence_threshold: float = 0.55,
        silence_db_threshold: float = -42.0,
    ):
        self.confidence_threshold = confidence_threshold
        self.vad = VoiceActivityDetector(silence_db_threshold=silence_db_threshold)
        self.extractor = LogMelExtractor()
        self.model = None
        self.labels: List[str] = []
        self.checkpoint_path: Optional[str] = None

        if checkpoint_path:
            self.try_load_checkpoint(checkpoint_path)

    def try_load_checkpoint(self, checkpoint_path: Path | str) -> bool:
        """Loads a trained KWS checkpoint if present; never fails Jarvis startup if absent."""
        p = Path(checkpoint_path)
        if not p.exists():
            logger.info(f"KWS checkpoint not present at '{p}'; running in unloaded standby mode.")
            return False
        try:
            meta_path = p.with_suffix(".meta.json")
            if not meta_path.exists():
                raise FileNotFoundError(f"KWS checkpoint metadata missing: '{meta_path}'")

            meta = json.loads(meta_path.read_text(encoding="utf-8"))
            labels = meta["labels"]
            model = build_kws_model(
                arch=meta.get("arch", "ds_cnn"),
                num_classes=len(labels),
                labels=labels,
                base_channels=int(meta.get("base_channels", 48)),
            )
            state_dict = torch.load(p, map_location="cpu", weights_only=True)
            model.load_state_dict(state_dict)
            model.eval()
            self.model = model
            self.labels = labels
            self.checkpoint_path = str(p)
            logger.info(f"Loaded KWS checkpoint '{p}' ({len(self.labels)} labels).")
            return True
        except Exception as exc:
            logger.warning(f"Failed to load KWS checkpoint '{p}': {exc}")
            self.model = None
            self.labels = []
            return False

    def predict_waveform(self, waveform: np.ndarray, sample_rate: int = TARGET_SAMPLE_RATE) -> KeywordPrediction:
        """Classifies a 16 kHz mono waveform into known command, `_unknown_`, or `_silence_`."""
        if sample_rate != TARGET_SAMPLE_RATE:
            waveform = resample_linear(waveform, orig_sr=sample_rate, target_sr=TARGET_SAMPLE_RATE)

        # Measure raw energy before peak normalization for genuine silence detection
        raw_clipped = preprocess_waveform(waveform, target_samples=TARGET_NUM_SAMPLES, peak_normalize=False)
        vad_res = self.vad.analyze(raw_clipped)
        if vad_res.is_silence:
            return KeywordPrediction(
                label=SILENCE,
                confidence=1.0,
                is_known_command=False,
                is_unknown=False,
                is_silence=True,
                model_loaded=self.model is not None,
                language="en",
            )

        if self.model is None or not self.labels:
            # No trained KWS checkpoint loaded: report speech detected as _unknown_ cleanly
            return KeywordPrediction(
                label=UNKNOWN_LABEL,
                confidence=0.0,
                is_known_command=False,
                is_unknown=True,
                is_silence=False,
                model_loaded=False,
                language="en",
            )

        norm_wave = preprocess_waveform(raw_clipped, target_samples=TARGET_NUM_SAMPLES, peak_normalize=True)
        features = self.extractor(norm_wave).unsqueeze(0)  # (1, 1, n_mels, n_frames)
        with torch.no_grad():
            logits = self.model(features)
            probs = F.softmax(logits, dim=-1).squeeze(0).cpu().numpy()

        best_idx = int(np.argmax(probs))
        best_label = self.labels[best_idx]
        best_conf = float(probs[best_idx])

        # Confidence gating: low-confidence predictions fall back to _unknown_
        if best_label in WORDS and best_conf < self.confidence_threshold:
            mapped_label = UNKNOWN_LABEL
        else:
            mapped_label = best_label

        is_silence = mapped_label == SILENCE
        is_known = mapped_label in WORDS
        is_unknown = (not is_silence) and (not is_known)

        scores = {lbl: round(float(probs[i]), 4) for i, lbl in enumerate(self.labels)}
        return KeywordPrediction(
            label=mapped_label,
            confidence=round(best_conf, 4),
            is_known_command=is_known,
            is_unknown=is_unknown,
            is_silence=is_silence,
            model_loaded=True,
            language="en",
            scores=scores,
        )

    def predict_wav_bytes(self, wav_bytes: bytes) -> KeywordPrediction:
        waveform, sr = decode_wav_bytes(wav_bytes, target_sr=TARGET_SAMPLE_RATE)
        return self.predict_waveform(waveform, sample_rate=sr)


class SpeechToTextProvider(ABC):
    """
    Replaceable STT provider interface.
    Keeps multilingual speech recognition (e.g., Odia `or-IN`, Hindi `hi-IN`,
    English `en-US` via WebSpeech, Whisper, or Indic ASR) separate from
    the English-only Speech Commands KWS model.
    """

    provider_name: str = "abstract"
    supported_languages: Tuple[str, ...] = ()

    @abstractmethod
    def transcribe(self, audio_bytes: bytes, language: str = "en-US") -> Dict[str, Any]:
        pass


class BrowserDelegatedSTTProvider(SpeechToTextProvider):
    """
    Represents the existing browser Web Speech API STT active in `frontend/`.
    Prevents duplicate server-side STT engines while preserving multilingual routing.
    """

    provider_name = "browser_webspeech"
    supported_languages = ("en-US", "en-GB", "hi-IN", "or-IN")

    def transcribe(self, audio_bytes: bytes, language: str = "en-US") -> Dict[str, Any]:
        return {
            "provider": self.provider_name,
            "language": language,
            "transcript": None,
            "delegated_to_client": True,
            "message": "Multilingual STT is handled by the client SpeechRecognition pipeline or future attached ASR model.",
        }


class MultilingualSpeechRouter:
    """
    Routes audio/transcripts based on language:
    - English (`en*`): supports Speech Commands KWS + STT
    - Non-English (`hi*`, `or*`, etc.): explicitly bypasses English KWS and routes
      directly to multilingual STT providers.
    """

    def __init__(
        self,
        keyword_spotter: Optional[KeywordSpotter] = None,
        stt_provider: Optional[SpeechToTextProvider] = None,
    ):
        self.keyword_spotter = keyword_spotter or KeywordSpotter()
        self.stt_provider = stt_provider or BrowserDelegatedSTTProvider()

    def supports_kws(self, language: str) -> bool:
        return language.strip().lower().startswith("en")


class IntentClassifier:
    """
    Deterministic command/intent mapper converting recognized English keywords
    or transcripts into safe, structured intents without executing commands directly.
    """

    KEYWORD_INTENTS: Dict[str, Dict[str, str]] = {
        "yes": {"intent": "CONFIRMATION_APPROVE", "action_hint": "confirm_pending"},
        "no": {"intent": "CONFIRMATION_REJECT", "action_hint": "reject_pending"},
        "stop": {"intent": "VOICE_OR_TASK_STOP", "action_hint": "stop_active"},
        "go": {"intent": "EXECUTION_PROCEED", "action_hint": "resume_or_proceed"},
        "up": {"intent": "UI_NAVIGATE_UP", "action_hint": "scroll_or_volume_up"},
        "down": {"intent": "UI_NAVIGATE_DOWN", "action_hint": "scroll_or_volume_down"},
        "left": {"intent": "UI_NAVIGATE_LEFT", "action_hint": "previous_item"},
        "right": {"intent": "UI_NAVIGATE_RIGHT", "action_hint": "next_item"},
        "on": {"intent": "SUBSYSTEM_ENABLE", "action_hint": "enable_feature"},
        "off": {"intent": "SUBSYSTEM_DISABLE", "action_hint": "disable_feature"},
    }

    def classify(self, text_or_keyword: str, language: str = "en") -> Dict[str, Any]:
        clean = (text_or_keyword or "").strip().lower()
        if not clean or clean == SILENCE:
            return {"intent": "SILENCE", "recognized": False, "keyword": SILENCE, "language": language}

        if clean == UNKNOWN_LABEL:
            return {
                "intent": "UNKNOWN_SPEECH",
                "recognized": False,
                "keyword": UNKNOWN_LABEL,
                "language": language,
                "route_to": "stt_or_brain_boundary",
            }

        if language.lower().startswith("en") and clean in self.KEYWORD_INTENTS:
            spec = self.KEYWORD_INTENTS[clean]
            return {
                "intent": spec["intent"],
                "action_hint": spec["action_hint"],
                "recognized": True,
                "keyword": clean,
                "language": language,
                "route_to": "execution_or_hud",
            }

        return {
            "intent": "NATURAL_DIRECTIVE",
            "recognized": True,
            "transcript": text_or_keyword.strip(),
            "language": language,
            "route_to": "brain_adapter_boundary",
        }


class SpeechIntelligencePipeline:
    """Unified modular voice-intelligence coordinator for JARVIS."""

    def __init__(self, checkpoint_path: Optional[Path | str] = None):
        self.vad = VoiceActivityDetector()
        self.wake_word = PhraseWakeWordDetector()
        self.keyword_spotter = KeywordSpotter(checkpoint_path=checkpoint_path)
        self.multilingual_router = MultilingualSpeechRouter(keyword_spotter=self.keyword_spotter)
        self.intent_classifier = IntentClassifier()

    def process_audio_command(self, wav_bytes: bytes, language: str = "en-US") -> Dict[str, Any]:
        """Processes raw WAV audio through VAD -> KWS (English only) -> Intent classification."""
        if not self.multilingual_router.supports_kws(language):
            stt_res = self.multilingual_router.stt_provider.transcribe(wav_bytes, language=language)
            return {
                "language": language,
                "kws_applied": False,
                "reason": "Speech Commands KWS supports English only; routed to multilingual STT.",
                "stt": stt_res,
            }

        pred = self.keyword_spotter.predict_wav_bytes(wav_bytes)
        intent = self.intent_classifier.classify(pred.label, language=language)
        return {
            "language": language,
            "kws_applied": True,
            "prediction": {
                "label": pred.label,
                "confidence": pred.confidence,
                "is_known_command": pred.is_known_command,
                "is_unknown": pred.is_unknown,
                "is_silence": pred.is_silence,
                "model_loaded": pred.model_loaded,
            },
            "intent": intent,
        }

    def process_transcript(self, transcript: str, language: str = "en-US") -> Dict[str, Any]:
        """Processes a client STT transcript through WakeWord detection and Intent classification."""
        wake = self.wake_word.detect(transcript=transcript)
        cmd_text = transcript
        if wake["detected"] and wake["wake_word"]:
            stripped = transcript.strip()
            w_lower = wake["wake_word"].lower()
            if stripped.lower().startswith(w_lower):
                remainder = stripped[len(w_lower):].lstrip(" ,:;-")
                if remainder:
                    cmd_text = remainder
        intent = self.intent_classifier.classify(cmd_text, language=language)
        return {
            "language": language,
            "wake_word": wake,
            "intent": intent,
        }

    def get_capabilities(self) -> Dict[str, Any]:
        return {
            "english_kws_commands": WORDS,
            "unknown_label": UNKNOWN_LABEL,
            "silence_label": SILENCE,
            "kws_model_loaded": self.keyword_spotter.model is not None,
            "kws_checkpoint": self.keyword_spotter.checkpoint_path,
            "multilingual_stt_provider": self.multilingual_router.stt_provider.provider_name,
            "supported_stt_languages": list(self.multilingual_router.stt_provider.supported_languages),
            "kws_language_restriction": "en (English spoken commands only; Odia/Hindi handled separately)",
        }


speech_intelligence = SpeechIntelligencePipeline()
