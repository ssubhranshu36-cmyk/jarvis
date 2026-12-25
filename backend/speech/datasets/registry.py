"""
JARVIS Speech Dataset Registry.

Keeps independent speech datasets cleanly separated by domain, language scope,
storage root, licensing, and intended JARVIS subsystem.
"""

from __future__ import annotations

from dataclasses import dataclass, asdict
from pathlib import Path
from typing import Any, Dict, List

from backend.core.config import settings


@dataclass(frozen=True)
class RegisteredSpeechDataset:
    key: str
    name: str
    source: str
    dataset_id: str
    languages: List[str]
    license_id: str
    root_dir: Path
    subsystem: str
    notes: str
    speaker_identification_allowed: bool = True
    auto_download_on_startup: bool = False
    auto_train_on_startup: bool = False

    def to_dict(self) -> Dict[str, Any]:
        payload = asdict(self)
        payload["root_dir"] = str(self.root_dir)
        payload["root_exists"] = self.root_dir.exists()
        return payload


class SpeechDatasetRegistry:
    """Central read-only registry isolating speech datasets inside JARVIS."""

    def __init__(
        self,
        speech_commands_dir: Path | str | None = None,
        common_voice_dir: Path | str | None = None,
    ):
        self._datasets: Dict[str, RegisteredSpeechDataset] = {
            "google_speech_commands": RegisteredSpeechDataset(
                key="google_speech_commands",
                name="Google Speech Commands (v0.01 & v0.02)",
                source="https://huggingface.co/datasets/google/speech_commands",
                dataset_id="c68e20323c04503fcf596b512a5cd054d20c7534",
                languages=["en"],
                license_id="CC-BY-4.0",
                root_dir=Path(speech_commands_dir or settings.SPEECH_DATA_DIR),
                subsystem="english_keyword_spotting",
                notes="English-only short command spotting; kept isolated from Odia/Hindi STT.",
                speaker_identification_allowed=True,
            ),
            "common_voice_7_0_single_word": RegisteredSpeechDataset(
                key="common_voice_7_0_single_word",
                name="Common Voice 7.0 - Single Word Target Segment",
                source=f"https://mozilladatacollective.com/datasets/{settings.COMMON_VOICE_DATASET_ID}",
                dataset_id=settings.COMMON_VOICE_DATASET_ID,
                languages=["mul"],
                license_id="CC0-1.0",
                root_dir=Path(common_voice_dir or settings.COMMON_VOICE_DATA_DIR),
                subsystem="single_word_digits_and_yes_no",
                notes=(
                    "Mozilla Data Collective target segment (numbers 0-9, yes/no across "
                    "multiple languages). Strictly separated from Google Speech Commands, "
                    "general ASR, TTS, and the AI Brain."
                ),
                speaker_identification_allowed=False,
            ),
        }

    def list_datasets(self) -> List[Dict[str, Any]]:
        return [spec.to_dict() for spec in self._datasets.values()]

    def get(self, key: str) -> RegisteredSpeechDataset:
        if key not in self._datasets:
            raise KeyError(
                f"Unknown registered speech dataset '{key}'. "
                f"Available: {list(self._datasets.keys())}"
            )
        return self._datasets[key]


dataset_registry = SpeechDatasetRegistry()
