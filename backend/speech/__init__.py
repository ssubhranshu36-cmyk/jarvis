"""
JARVIS Speech Intelligence Module.

Inference-safe package entrypoint: exposes speech constants, feature extraction,
and runtime speech intelligence without eagerly importing training pipelines or
HuggingFace dataset builders at backend startup.
"""

from __future__ import annotations

import importlib
from typing import Any

from backend.speech.constants import (
    WORDS,
    UNKNOWN_WORDS_V1,
    UNKNOWN_WORDS_V2,
    SILENCE,
    LABELS_V1,
    LABELS_V2,
)
from backend.speech.features import LogMelExtractor, compute_rms_db
from backend.speech.intelligence import (
    SpeechIntelligencePipeline,
    VoiceActivityDetector,
    WakeWordDetector,
    KeywordSpotter,
    SpeechToTextProvider,
    MultilingualSpeechRouter,
    IntentClassifier,
    speech_intelligence,
)

_LAZY_DATASET_EXPORTS = {
    "SpeechCommandsDatasetManager": "backend.speech.datasets.loader",
    "SpeechCommandsSample": "backend.speech.datasets.loader",
    "AudioLoadError": "backend.speech.audio_utils",
    "DatasetNotFoundError": "backend.speech.datasets.loader",
}


def __getattr__(name: str) -> Any:
    if name in _LAZY_DATASET_EXPORTS:
        mod = importlib.import_module(_LAZY_DATASET_EXPORTS[name])
        return getattr(mod, name)
    raise AttributeError(f"module '{__name__}' has no attribute '{name}'")


__all__ = [
    "WORDS",
    "UNKNOWN_WORDS_V1",
    "UNKNOWN_WORDS_V2",
    "SILENCE",
    "LABELS_V1",
    "LABELS_V2",
    "SpeechCommandsDatasetManager",
    "SpeechCommandsSample",
    "AudioLoadError",
    "DatasetNotFoundError",
    "LogMelExtractor",
    "compute_rms_db",
    "SpeechIntelligencePipeline",
    "VoiceActivityDetector",
    "WakeWordDetector",
    "KeywordSpotter",
    "SpeechToTextProvider",
    "MultilingualSpeechRouter",
    "IntentClassifier",
    "speech_intelligence",
]
