"""
JARVIS Independent Common Voice 7.0 Single Word Target Module.

Provides:
- Multilingual spoken digit recognition (`0-9`)
- Yes/No detection (`yes`, `no`)
- Language-specific sample filtering & MP3 audio preprocessing (e.g., Odia `or`, English `en`)
- Transcript normalization and target mapping
- Replaceable PyTorch classification models & genuine dataset evaluation

Isolation Guarantee:
- Strictly separate from Google Speech Commands (`KeywordSpotter`), general conversational
  ASR (`SpeechToTextProvider`), TTS (`VoiceService.speak`), and the JARVIS AI Brain.
- Never auto-downloads or auto-trains during JARVIS startup.
- Respects CC0-1.0 terms and omits speaker identification.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

import numpy as np
import torch
import torch.nn.functional as F
from torch.utils.data import Dataset

from backend.core.logger import logger
from backend.speech.datasets.common_voice import (
    CommonVoiceClipRecord,
    CommonVoiceError,
    CommonVoiceInspector,
    decode_common_voice_audio,
)
from backend.speech.datasets.loader import TARGET_NUM_SAMPLES, TARGET_SAMPLE_RATE, preprocess_waveform
from backend.speech.features import LogMelExtractor
from backend.speech.models.kws_cnn import build_kws_model


DIGIT_LABELS: Tuple[str, ...] = tuple(f"digit_{i}" for i in range(10))
YES_NO_LABELS: Tuple[str, ...] = ("yes", "no")
ALL_TARGET_LABELS: Tuple[str, ...] = DIGIT_LABELS + YES_NO_LABELS
UNKNOWN_TARGET = "unknown"


# Canonical transcript lexicons per language for digits (0-9) and yes/no.
# Extended cleanly per language without assuming unseen languages exist in a dataset.
BASE_LEXICONS: Dict[str, Dict[str, str]] = {
    "common": {
        "0": "digit_0",
        "1": "digit_1",
        "2": "digit_2",
        "3": "digit_3",
        "4": "digit_4",
        "5": "digit_5",
        "6": "digit_6",
        "7": "digit_7",
        "8": "digit_8",
        "9": "digit_9",
    },
    "en": {
        "zero": "digit_0",
        "oh": "digit_0",
        "one": "digit_1",
        "two": "digit_2",
        "three": "digit_3",
        "four": "digit_4",
        "five": "digit_5",
        "six": "digit_6",
        "seven": "digit_7",
        "eight": "digit_8",
        "nine": "digit_9",
        "yes": "yes",
        "no": "no",
    },
    # Odia (`or`) numerals & spoken digits / yes-no words
    "or": {
        "୦": "digit_0",
        "ଶୂନ": "digit_0",
        "ଶୂନ୍ୟ": "digit_0",
        "୧": "digit_1",
        "ଏକ": "digit_1",
        "୨": "digit_2",
        "ଦୁଇ": "digit_2",
        "୩": "digit_3",
        "ତିନି": "digit_3",
        "୪": "digit_4",
        "ଚାରି": "digit_4",
        "୫": "digit_5",
        "ପାଞ୍ଚ": "digit_5",
        "୬": "digit_6",
        "ଛଅ": "digit_6",
        "୭": "digit_7",
        "ସାତ": "digit_7",
        "୮": "digit_8",
        "ଆଠ": "digit_8",
        "୯": "digit_9",
        "ନଅ": "digit_9",
        "ହଁ": "yes",
        "ନା": "no",
        "ନାହିଁ": "no",
    },
}


@dataclass(frozen=True)
class TargetMapping:
    label: str
    category: str  # "digits", "yes_no", or "unknown"
    normalized_transcript: str
    language: str
    matched: bool


@dataclass
class TargetWordPrediction:
    task: str
    label: str
    confidence: float
    matched: bool
    model_loaded: bool
    language: str
    scores: Dict[str, float] = field(default_factory=dict)


def normalize_transcript_text(text: str) -> str:
    """Normalizes Unicode (NFC), strips punctuation/whitespace, and lowercases Latin tokens."""
    cleaned = unicodedata.normalize("NFC", (text or "").strip())
    # Strip trailing/leading punctuation while preserving Odia/Indic combining marks (Mn, Mc)
    cleaned = re.sub(r"^[\s.,!?;:\"'`~()\[\]{}\-]+|[\s.,!?;:\"'`~()\[\]{}\-]+$", "", cleaned)
    return cleaned.lower()


class TargetWordMapper:
    """Maps Common Voice transcripts (`0-9`, `yes`, `no`) across languages to canonical target classes."""

    def __init__(self, extra_lexicons: Optional[Dict[str, Dict[str, str]]] = None):
        self.lexicons: Dict[str, Dict[str, str]] = {
            lang: {normalize_transcript_text(k): v for k, v in mapping.items()}
            for lang, mapping in BASE_LEXICONS.items()
        }
        if extra_lexicons:
            for lang, mapping in extra_lexicons.items():
                target = self.lexicons.setdefault(lang.lower(), {})
                for k, v in mapping.items():
                    target[normalize_transcript_text(k)] = v

    @staticmethod
    def labels_for_task(task: str) -> Tuple[str, ...]:
        if task == "digits":
            return DIGIT_LABELS
        if task == "yes_no":
            return YES_NO_LABELS
        if task == "all":
            return ALL_TARGET_LABELS
        raise ValueError(f"Unsupported task '{task}'. Expected 'digits', 'yes_no', or 'all'.")

    def map_transcript(
        self,
        transcript: str,
        language: str = "en",
        task: str = "all",
    ) -> TargetMapping:
        norm = normalize_transcript_text(transcript)
        lang_key = (language or "en").strip().lower().split("-")[0]

        mapped: Optional[str] = None
        if norm:
            if lang_key in self.lexicons and norm in self.lexicons[lang_key]:
                mapped = self.lexicons[lang_key][norm]
            elif norm in self.lexicons["common"]:
                mapped = self.lexicons["common"][norm]
            else:
                # Fallback lookup across known language lexicons when language tag is generic (`mul`)
                for key, table in self.lexicons.items():
                    if key not in ("common", lang_key) and norm in table:
                        mapped = table[norm]
                        break

        allowed = self.labels_for_task(task)
        if mapped is None or mapped not in allowed:
            return TargetMapping(
                label=UNKNOWN_TARGET,
                category="unknown",
                normalized_transcript=norm,
                language=lang_key,
                matched=False,
            )

        category = "digits" if mapped in DIGIT_LABELS else "yes_no"
        return TargetMapping(
            label=mapped,
            category=category,
            normalized_transcript=norm,
            language=lang_key,
            matched=True,
        )


def preprocess_common_voice_file(
    audio_path: Path | str,
    target_sr: int = TARGET_SAMPLE_RATE,
    target_samples: int = TARGET_NUM_SAMPLES,
) -> np.ndarray:
    """Decodes an extracted Common Voice `.mp3`/`.wav` file into 16 kHz mono normalized PCM."""
    waveform, sr, _ = decode_common_voice_audio(audio_path, target_sr=target_sr)
    return preprocess_waveform(waveform, target_samples=target_samples, peak_normalize=True)


class CommonVoiceTargetDataset(Dataset):
    """
    Language-specific PyTorch dataset wrapper for Common Voice 7.0 Single Word Target Segment.
    Supports independent `digits` (0-9), `yes_no`, or `all` task filtering.
    """

    def __init__(
        self,
        records: Sequence[CommonVoiceClipRecord],
        task: str = "all",
        languages: Optional[Sequence[str]] = None,
        splits: Optional[Sequence[str]] = None,
        mapper: Optional[TargetWordMapper] = None,
        extract_features: bool = True,
    ):
        self.task = task
        self.mapper = mapper or TargetWordMapper()
        self.labels = self.mapper.labels_for_task(task)
        self.label_to_id = {lbl: idx for idx, lbl in enumerate(self.labels)}
        self.extractor = LogMelExtractor() if extract_features else None

        lang_filter = {l.strip().lower() for l in languages} if languages else None
        split_filter = {s.strip().lower() for s in splits} if splits else None

        self.samples: List[Tuple[CommonVoiceClipRecord, TargetMapping]] = []
        for rec in records:
            rec_lang = rec.language.strip().lower()
            if lang_filter is not None and rec_lang not in lang_filter and rec_lang.split("-")[0] not in lang_filter:
                continue
            if split_filter is not None and rec.split.strip().lower() not in split_filter:
                continue
            mapping = self.mapper.map_transcript(rec.transcript, language=rec_lang, task=task)
            if mapping.matched and mapping.label in self.label_to_id:
                self.samples.append((rec, mapping))

    def __len__(self) -> int:
        return len(self.samples)

    def __getitem__(self, idx: int) -> Dict[str, Any]:
        rec, mapping = self.samples[idx]
        waveform = preprocess_common_voice_file(rec.audio_path)
        item: Dict[str, Any] = {
            "waveform": torch.from_numpy(waveform),
            "label": mapping.label,
            "label_id": self.label_to_id[mapping.label],
            "language": rec.language,
            "split": rec.split,
            "transcript": rec.transcript,
            "audio_path": rec.audio_path,
        }
        if self.extractor is not None:
            item["features"] = self.extractor(waveform)
        return item


class CommonVoiceTargetRecognizer:
    """
    Independent spoken-digit (0-9) and Yes/No recognizer built atop replaceable CNN architecture.
    Operates strictly separately from Speech Commands KWS, general ASR, TTS, and the AI Brain.
    Starts in unloaded standby mode until explicitly loaded or trained.
    """

    def __init__(
        self,
        task: str = "all",
        architecture: str = "ds_cnn",
        confidence_threshold: float = 0.5,
    ):
        self.task = task
        self.labels = list(TargetWordMapper.labels_for_task(task))
        self.architecture = architecture
        self.confidence_threshold = confidence_threshold
        self.extractor = LogMelExtractor()
        self.model: Optional[torch.nn.Module] = None

    def initialize_untrained_model(self) -> torch.nn.Module:
        """Initializes a fresh untrained model with random weights for manual training/testing."""
        self.model = build_kws_model(
            arch=self.architecture, num_classes=len(self.labels), labels=self.labels
        )
        self.model.eval()
        return self.model

    def save_checkpoint(self, path: Path | str, metadata: Optional[Dict[str, Any]] = None) -> Path:
        if self.model is None:
            raise CommonVoiceError("Cannot save checkpoint: no model initialized.")
        dst = Path(path)
        dst.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "task": self.task,
            "architecture": self.architecture,
            "labels": self.labels,
            "model_state_dict": self.model.state_dict(),
            "metadata": metadata or {},
        }
        torch.save(payload, dst)
        return dst

    def load_checkpoint(self, path: Path | str, device: str = "cpu") -> None:
        src = Path(path)
        if not src.is_file():
            raise FileNotFoundError(f"Common Voice checkpoint not found: '{src}'")
        payload = torch.load(src, map_location=device, weights_only=True)
        self.task = payload.get("task", self.task)
        self.architecture = payload.get("architecture", self.architecture)
        self.labels = list(payload.get("labels", self.labels))
        model = build_kws_model(arch=self.architecture, num_classes=len(self.labels), labels=self.labels)
        model.load_state_dict(payload["model_state_dict"])
        model.to(device)
        model.eval()
        self.model = model

    def predict_waveform(self, waveform: np.ndarray, language: str = "en") -> TargetWordPrediction:
        if self.model is None:
            return TargetWordPrediction(
                task=self.task,
                label=UNKNOWN_TARGET,
                confidence=0.0,
                matched=False,
                model_loaded=False,
                language=language,
            )
        norm = preprocess_waveform(waveform, target_samples=TARGET_NUM_SAMPLES, peak_normalize=True)
        feats = self.extractor(norm).unsqueeze(0)
        with torch.no_grad():
            logits = self.model(feats)
            probs = F.softmax(logits, dim=-1).squeeze(0).cpu().numpy()

        best_idx = int(np.argmax(probs))
        best_label = self.labels[best_idx]
        best_conf = float(probs[best_idx])
        matched = best_conf >= self.confidence_threshold
        scores = {lbl: round(float(probs[i]), 4) for i, lbl in enumerate(self.labels)}
        return TargetWordPrediction(
            task=self.task,
            label=best_label if matched else UNKNOWN_TARGET,
            confidence=round(best_conf, 4),
            matched=matched,
            model_loaded=True,
            language=language,
            scores=scores,
        )

    def predict_audio_file(self, audio_path: Path | str, language: str = "en") -> TargetWordPrediction:
        waveform = preprocess_common_voice_file(audio_path)
        return self.predict_waveform(waveform, language=language)


class CommonVoiceEvaluator:
    """
    Evaluates transcript alignment and genuine model metrics on Common Voice datasets.
    Never fabricates model accuracy.
    """

    def __init__(self, mapper: Optional[TargetWordMapper] = None):
        self.mapper = mapper or TargetWordMapper()

    def evaluate_transcript_alignment(
        self,
        records: Sequence[CommonVoiceClipRecord],
        task: str = "all",
    ) -> Dict[str, Any]:
        total = len(records)
        matched_count = 0
        unmatched_examples: List[Dict[str, str]] = []
        per_language: Dict[str, Dict[str, int]] = {}
        per_label: Dict[str, int] = {}

        for rec in records:
            lang = rec.language.strip().lower()
            bucket = per_language.setdefault(lang, {"total": 0, "matched": 0, "unmatched": 0, "digits": 0, "yes_no": 0})
            bucket["total"] += 1

            mapping = self.mapper.map_transcript(rec.transcript, language=lang, task=task)
            if mapping.matched:
                matched_count += 1
                bucket["matched"] += 1
                if mapping.category == "digits":
                    bucket["digits"] += 1
                elif mapping.category == "yes_no":
                    bucket["yes_no"] += 1
                per_label[mapping.label] = per_label.get(mapping.label, 0) + 1
            else:
                bucket["unmatched"] += 1
                if len(unmatched_examples) < 25:
                    unmatched_examples.append(
                        {"language": lang, "transcript": rec.transcript, "clip": rec.clip_rel_path}
                    )

        coverage = round(matched_count / total, 4) if total > 0 else 0.0
        return {
            "task": task,
            "total_records": total,
            "matched_records": matched_count,
            "unmatched_records": total - matched_count,
            "transcript_alignment_rate": coverage,
            "per_language": dict(sorted(per_language.items())),
            "per_label": dict(sorted(per_label.items())),
            "unmatched_examples": unmatched_examples,
        }

    def evaluate_classifier(
        self,
        recognizer: CommonVoiceTargetRecognizer,
        dataset: CommonVoiceTargetDataset,
    ) -> Dict[str, Any]:
        if recognizer.model is None:
            raise CommonVoiceError("Cannot evaluate classifier: recognizer model is not loaded.")
        if len(dataset) == 0:
            raise CommonVoiceError("Cannot evaluate classifier: dataset split has 0 samples.")

        n_classes = len(recognizer.labels)
        confusion = np.zeros((n_classes, n_classes), dtype=np.int64)
        total = 0
        correct = 0
        total_loss = 0.0
        label_to_idx = {lbl: idx for idx, lbl in enumerate(recognizer.labels)}

        recognizer.model.eval()
        with torch.no_grad():
            for i in range(len(dataset)):
                item = dataset[i]
                feats = item["features"].unsqueeze(0)
                target_idx = int(label_to_idx[item["label"]])
                logits = recognizer.model(feats)
                loss = float(F.cross_entropy(logits, torch.tensor([target_idx])).item())
                pred_idx = int(torch.argmax(logits, dim=-1).item())

                total_loss += loss
                total += 1
                if pred_idx == target_idx:
                    correct += 1
                confusion[target_idx, pred_idx] += 1

        return {
            "task": recognizer.task,
            "num_samples": total,
            "accuracy": round(correct / total, 4),
            "avg_loss": round(total_loss / total, 4),
            "labels": recognizer.labels,
            "confusion_matrix": confusion.tolist(),
        }


class CommonVoiceService:
    """High-level facade coordinating preflight, SDK acquisition, inventory, and digit/yes-no evaluation."""

    def __init__(self, root_dir: Optional[Path | str] = None):
        self.inspector = CommonVoiceInspector(root_dir=root_dir)
        self.manager = self.inspector.manager
        self.mapper = TargetWordMapper()
        self.evaluator = CommonVoiceEvaluator(mapper=self.mapper)
        self.digit_recognizer = CommonVoiceTargetRecognizer(task="digits")
        self.yes_no_recognizer = CommonVoiceTargetRecognizer(task="yes_no")

    def status(self, check_remote: bool = False) -> Dict[str, Any]:
        pre = self.manager.preflight_check(check_remote=check_remote)
        return {
            "dataset_id": self.manager.dataset_id,
            "preflight": pre,
            "digit_recognizer_loaded": self.digit_recognizer.model is not None,
            "yes_no_recognizer_loaded": self.yes_no_recognizer.model is not None,
            "isolated_from_speech_commands": True,
            "isolated_from_ai_brain": True,
        }
