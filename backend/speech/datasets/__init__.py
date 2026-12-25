"""
Speech dataset definitions, registry, and loaders for JARVIS.

Uses PEP 562 lazy attribute loading so importing inference modules under
`backend.speech` never eagerly triggers optional HuggingFace `datasets`
builder classes (`SpeechCommands`, `SpeechCommandsConfig`) at startup.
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

_LAZY_EXPORTS = {
    "SpeechCommands": "backend.speech.datasets.speech_commands",
    "SpeechCommandsConfig": "backend.speech.datasets.speech_commands",
    "HAS_HF_DATASETS": "backend.speech.datasets.speech_commands",
    "HF_DATASETS_ERROR": "backend.speech.datasets.speech_commands",
    "SpeechCommandsDatasetManager": "backend.speech.datasets.loader",
    "SpeechCommandsSample": "backend.speech.datasets.loader",
    "AudioLoadError": "backend.speech.audio_utils",
    "DatasetNotFoundError": "backend.speech.datasets.loader",
    "SpeechDatasetRegistry": "backend.speech.datasets.registry",
    "RegisteredSpeechDataset": "backend.speech.datasets.registry",
    "dataset_registry": "backend.speech.datasets.registry",
    "COMMON_VOICE_DATASET_ID": "backend.speech.datasets.common_voice",
    "COMMON_VOICE_LICENSE": "backend.speech.datasets.common_voice",
    "CommonVoiceManager": "backend.speech.datasets.common_voice",
    "CommonVoiceInspector": "backend.speech.datasets.common_voice",
    "CommonVoiceClipRecord": "backend.speech.datasets.common_voice",
    "CommonVoiceError": "backend.speech.datasets.common_voice",
    "CommonVoiceAuthError": "backend.speech.datasets.common_voice",
    "CommonVoiceDiskSpaceError": "backend.speech.datasets.common_voice",
    "CommonVoiceAudioDecodeError": "backend.speech.datasets.common_voice",
}


def __getattr__(name: str) -> Any:
    if name in _LAZY_EXPORTS:
        mod = importlib.import_module(_LAZY_EXPORTS[name])
        return getattr(mod, name)
    raise AttributeError(f"module '{__name__}' has no attribute '{name}'")


__all__ = [
    "WORDS",
    "UNKNOWN_WORDS_V1",
    "UNKNOWN_WORDS_V2",
    "SILENCE",
    "LABELS_V1",
    "LABELS_V2",
    *_LAZY_EXPORTS.keys(),
]
