"""
JARVIS Speech Commands Dataset Integration Layer.

Provides zero-extra-dependency (stdlib + numpy + torch) loading, caching,
audio preprocessing/normalization at 16 kHz, label mapping (standard 12-class
KWS vs full v0.01/v0.02 labels), unknown-word & background-silence handling,
and explicit on-demand downloading (never triggered at JARVIS startup).
"""

from __future__ import annotations

import io
import json
import os
import random
import tarfile
import urllib.error
import urllib.request
import wave
from dataclasses import dataclass, asdict
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

import numpy as np
import torch
from torch.utils.data import Dataset

from backend.core.logger import logger
from backend.speech.audio_utils import (
    AudioLoadError,
    decode_wav_bytes,
    load_wav_file,
    preprocess_waveform,
    resample_linear,
)
from backend.speech.constants import (
    WORDS,
    UNKNOWN_WORDS_V1,
    UNKNOWN_WORDS_V2,
    SILENCE,
    LABELS_V1,
    LABELS_V2,
    TARGET_SAMPLE_RATE,
    TARGET_NUM_SAMPLES,
    UNKNOWN_LABEL,
    STANDARD_KWS_LABELS,
    SPEECH_COMMANDS_DL_URL as _DL_URL,
    SPEECH_COMMANDS_LICENSE as _LICENSE,
)

SUPPORTED_VERSIONS = ("v0.01", "v0.02")
SUPPORTED_SPLITS = ("train", "validation", "test")


class DatasetNotFoundError(FileNotFoundError):
    """Raised when the requested Speech Commands version or split is missing on disk."""


@dataclass
class SpeechCommandsSample:
    """Metadata record for a single Speech Commands utterance."""

    file: str
    label: str
    mapped_label: str
    label_id: int
    is_unknown: bool
    is_silence: bool
    speaker_id: Optional[str]
    utterance_id: int
    split: str
    source_path: str
    archive_member: Optional[str] = None


def parse_utterance_metadata(rel_path: str) -> Tuple[str, Optional[str], int, bool, bool]:
    """
    Parses Speech Commands relative path (`<word>/<speaker>_nohash_<utt>.wav` or
    `_silence_/<file>.wav`) into `(word, speaker_id, utterance_id, is_unknown, is_silence)`.
    """
    norm = rel_path.replace("\\", "/").strip("/")
    parts = [p for p in norm.split("/") if p]
    if len(parts) < 2:
        raise AudioLoadError(f"Unexpected Speech Commands path layout: '{rel_path}'")

    word = parts[-2]
    audio_filename = parts[-1]
    is_silence = word == SILENCE
    is_unknown = (not is_silence) and (word not in WORDS)

    if is_silence:
        return word, None, 0, False, True

    stem = audio_filename[:-4] if audio_filename.lower().endswith(".wav") else audio_filename
    tokens = stem.split("_")
    if len(tokens) >= 3:
        speaker_id = tokens[0]
        try:
            utterance_id = int(tokens[-1])
        except ValueError:
            utterance_id = 0
    else:
        speaker_id = tokens[0] if tokens else None
        utterance_id = 0

    return word, speaker_id, utterance_id, is_unknown, False


def mix_background_noise(
    waveform: np.ndarray,
    noise_clip: np.ndarray,
    snr_db: float = 12.0,
) -> np.ndarray:
    """Mixes background noise into an utterance at the requested SNR (dB)."""
    sig = preprocess_waveform(waveform, peak_normalize=False)
    noise = preprocess_waveform(noise_clip, peak_normalize=False, random_crop=True)

    sig_rms = float(np.sqrt(np.mean(sig ** 2) + 1e-9))
    noise_rms = float(np.sqrt(np.mean(noise ** 2) + 1e-9))
    if noise_rms < 1e-6:
        return sig

    target_noise_rms = sig_rms / (10.0 ** (snr_db / 20.0))
    scaled_noise = noise * (target_noise_rms / noise_rms)
    mixed = sig + scaled_noise
    peak = float(np.max(np.abs(mixed)))
    if peak > 1.0:
        mixed = mixed / peak
    return mixed.astype(np.float32)


class SpeechCommandsDatasetManager:
    """
    Manages Speech Commands (`v0.01` / `v0.02`) download, local/archive indexing,
    metadata caching, label mapping, and split access for JARVIS.

    Strict Rule: NEVER downloads automatically on initialization or JARVIS startup.
    """

    DEFAULT_DATA_DIR = Path(__file__).resolve().parent.parent.parent.parent / "data" / "speech_commands"

    def __init__(
        self,
        data_dir: Optional[Path | str] = None,
        version: str = "v0.02",
        label_mode: str = "standard",
    ):
        if version not in SUPPORTED_VERSIONS:
            raise ValueError(f"Unsupported dataset version '{version}'. Choose from {SUPPORTED_VERSIONS}.")
        if label_mode not in ("standard", "full"):
            raise ValueError("label_mode must be 'standard' (12 KWS classes) or 'full' (all dataset words).")

        self.version = version
        self.label_mode = label_mode
        self.data_dir = Path(data_dir) if data_dir else self.DEFAULT_DATA_DIR
        self.version_dir = self.data_dir / self.version
        self.archives_version_dir = self.data_dir / "archives" / self.version
        self.cache_dir = self.data_dir / ".cache"

        self.raw_labels = list(LABELS_V1 if version == "v0.01" else LABELS_V2)
        self.labels = list(STANDARD_KWS_LABELS) if label_mode == "standard" else list(self.raw_labels)
        self.label_to_id: Dict[str, int] = {lbl: idx for idx, lbl in enumerate(self.labels)}
        self.id_to_label: Dict[int, str] = {idx: lbl for idx, lbl in enumerate(self.labels)}

    def get_dataset_info(self) -> Dict[str, Any]:
        """Returns version metadata, license, English-only scope note, and local availability."""
        splits_status = {}
        for sp in SUPPORTED_SPLITS:
            split_dir = self.version_dir / sp
            tar_file = self.archives_version_dir / f"{self.version}_{sp}.tar.gz"
            legacy_tar = self.version_dir / f"{self.version}_{sp}.tar.gz"
            has_archive = tar_file.is_file() or legacy_tar.is_file()
            splits_status[sp] = {
                "directory_exists": split_dir.is_dir(),
                "archive_exists": has_archive,
                "ready": split_dir.is_dir() or has_archive,
            }

        return {
            "version": self.version,
            "license": _LICENSE,
            "language": "en",
            "language_note": "English spoken commands only (does not cover Odia, Hindi, or multilingual STT).",
            "sample_rate_hz": TARGET_SAMPLE_RATE,
            "label_mode": self.label_mode,
            "num_classes": len(self.labels),
            "labels": self.labels,
            "core_commands": WORDS,
            "unknown_words": UNKNOWN_WORDS_V1 if self.version == "v0.01" else UNKNOWN_WORDS_V2,
            "silence_label": SILENCE,
            "data_dir": str(self.version_dir),
            "splits": splits_status,
        }

    def map_label(self, raw_label: str) -> Tuple[str, int, bool, bool]:
        """
        Maps a raw dataset folder/word label to the active taxonomy.

        Returns:
            `(mapped_label, label_id, is_unknown, is_silence)`
        """
        clean = raw_label.strip().lower()
        is_silence = clean == SILENCE
        is_unknown = (not is_silence) and (clean not in WORDS)

        if self.label_mode == "standard":
            if is_silence:
                mapped = SILENCE
            elif clean in WORDS:
                mapped = clean
            else:
                mapped = UNKNOWN_LABEL
        else:
            if clean in self.label_to_id:
                mapped = clean
            elif is_silence:
                mapped = SILENCE
            else:
                raise ValueError(f"Label '{raw_label}' is not valid for Speech Commands {self.version}.")

        return mapped, self.label_to_id[mapped], is_unknown, is_silence

    def download(
        self,
        splits: Sequence[str] = SUPPORTED_SPLITS,
        force: bool = False,
        timeout_sec: int = 60,
    ) -> Dict[str, str]:
        """
        Explicitly downloads requested Speech Commands split `.tar.gz` archives
        from the official source URL defined in `speech_commands.py`.
        Never invoked automatically during JARVIS startup.
        """
        self.version_dir.mkdir(parents=True, exist_ok=True)
        downloaded: Dict[str, str] = {}

        for sp in splits:
            if sp not in SUPPORTED_SPLITS:
                raise ValueError(f"Unsupported split '{sp}'. Choose from {SUPPORTED_SPLITS}.")

            dst = self.version_dir / f"{self.version}_{sp}.tar.gz"
            if dst.exists() and not force:
                logger.info(f"Speech Commands {self.version} ({sp}) already cached at {dst}")
                downloaded[sp] = str(dst)
                continue

            url = _DL_URL.format(name=self.version, split=sp)
            tmp_dst = self.version_dir / f"{self.version}_{sp}.tar.gz.part"
            logger.info(f"Downloading Speech Commands {self.version} ({sp}) from {url}...")
            try:
                with urllib.request.urlopen(url, timeout=timeout_sec) as resp, open(tmp_dst, "wb") as out:
                    while True:
                        chunk = resp.read(1024 * 256)
                        if not chunk:
                            break
                        out.write(chunk)
                os.replace(tmp_dst, dst)
                downloaded[sp] = str(dst)
                logger.info(f"Saved {dst}")
            except Exception as exc:
                if tmp_dst.exists():
                    tmp_dst.unlink(missing_ok=True)
                raise RuntimeError(f"Failed to download {url}: {exc}") from exc

        return downloaded

    def load_split(
        self,
        split: str = "train",
        use_cache: bool = True,
        rebuild_cache: bool = False,
        max_samples: Optional[int] = None,
    ) -> List[SpeechCommandsSample]:
        """
        Loads metadata index for a split (`train`, `validation`, or `test`) from
        an extracted split directory or `.tar.gz` archive, with optional JSON index caching.
        """
        if split not in SUPPORTED_SPLITS:
            raise ValueError(f"Unsupported split '{split}'. Choose from {SUPPORTED_SPLITS}.")

        cache_file = self.cache_dir / f"{self.version}_{self.label_mode}_{split}_index.json"
        if use_cache and not rebuild_cache and cache_file.exists():
            try:
                raw_items = json.loads(cache_file.read_text(encoding="utf-8"))
                samples = [SpeechCommandsSample(**item) for item in raw_items]
                return samples[:max_samples] if max_samples is not None else samples
            except Exception as exc:
                logger.warning(f"Cache read failed for {cache_file}, rebuilding: {exc}")

        split_dir = self.version_dir / split
        tar_path = self.archives_version_dir / f"{self.version}_{split}.tar.gz"
        legacy_tar_path = self.version_dir / f"{self.version}_{split}.tar.gz"

        if split_dir.is_dir():
            samples = self._scan_directory(split_dir, split=split)
        elif tar_path.is_file():
            samples = self._scan_tar_archive(tar_path, split=split)
        elif legacy_tar_path.is_file():
            samples = self._scan_tar_archive(legacy_tar_path, split=split)
        else:
            raise DatasetNotFoundError(
                f"Speech Commands {self.version} split '{split}' not found under '{self.version_dir}'. "
                f"Place extracted files in '{split_dir}' or archive at '{tar_path}', or run acquisition CLI."
            )

        if not samples:
            raise DatasetNotFoundError(
                f"Speech Commands {self.version} split '{split}' contains zero valid .wav files."
            )

        if use_cache:
            try:
                self.cache_dir.mkdir(parents=True, exist_ok=True)
                cache_file.write_text(
                    json.dumps([asdict(s) for s in samples], indent=2),
                    encoding="utf-8",
                )
            except Exception as exc:
                logger.warning(f"Unable to write dataset cache {cache_file}: {exc}")

        return samples[:max_samples] if max_samples is not None else samples

    def _scan_directory(self, split_dir: Path, split: str) -> List[SpeechCommandsSample]:
        samples: List[SpeechCommandsSample] = []
        for wav_path in sorted(split_dir.rglob("*.wav")):
            rel = wav_path.relative_to(split_dir).as_posix()
            try:
                raw_word, speaker_id, utt_id, is_unk, is_sil = parse_utterance_metadata(rel)
                mapped_label, label_id, _, _ = self.map_label(raw_word)
            except (AudioLoadError, ValueError) as exc:
                logger.warning(f"Skipping unrecognized sample '{rel}': {exc}")
                continue

            samples.append(
                SpeechCommandsSample(
                    file=rel,
                    label=raw_word,
                    mapped_label=mapped_label,
                    label_id=label_id,
                    is_unknown=is_unk,
                    is_silence=is_sil,
                    speaker_id=speaker_id,
                    utterance_id=utt_id,
                    split=split,
                    source_path=str(wav_path),
                    archive_member=None,
                )
            )
        return samples

    def _scan_tar_archive(self, tar_path: Path, split: str) -> List[SpeechCommandsSample]:
        samples: List[SpeechCommandsSample] = []
        with tarfile.open(tar_path, "r:gz") as tf:
            for member in tf.getmembers():
                if not member.isfile() or not member.name.lower().endswith(".wav"):
                    continue
                try:
                    raw_word, speaker_id, utt_id, is_unk, is_sil = parse_utterance_metadata(member.name)
                    mapped_label, label_id, _, _ = self.map_label(raw_word)
                except (AudioLoadError, ValueError) as exc:
                    logger.warning(f"Skipping unrecognized tar entry '{member.name}': {exc}")
                    continue

                samples.append(
                    SpeechCommandsSample(
                        file=member.name,
                        label=raw_word,
                        mapped_label=mapped_label,
                        label_id=label_id,
                        is_unknown=is_unk,
                        is_silence=is_sil,
                        speaker_id=speaker_id,
                        utterance_id=utt_id,
                        split=split,
                        source_path=str(tar_path),
                        archive_member=member.name,
                    )
                )
        samples.sort(key=lambda s: s.file)
        return samples

    def load_sample_audio(
        self,
        sample: SpeechCommandsSample,
        preprocess: bool = True,
        random_crop: bool = False,
    ) -> Tuple[np.ndarray, int]:
        """Reads and preprocesses the 16 kHz mono waveform for a sample."""
        if sample.archive_member:
            with tarfile.open(sample.source_path, "r:gz") as tf:
                fobj = tf.extractfile(sample.archive_member)
                if fobj is None:
                    raise AudioLoadError(f"Missing archive member '{sample.archive_member}'")
                wav_bytes = fobj.read()
            waveform, sr = decode_wav_bytes(wav_bytes, target_sr=TARGET_SAMPLE_RATE)
        else:
            waveform, sr = load_wav_file(sample.source_path, target_sr=TARGET_SAMPLE_RATE)

        if preprocess:
            waveform = preprocess_waveform(
                waveform,
                target_samples=TARGET_NUM_SAMPLES,
                peak_normalize=not sample.is_silence,
                random_crop=random_crop or sample.is_silence,
            )
        return waveform, sr

    def build_torch_dataset(
        self,
        split: str = "train",
        feature_extractor: Optional[Any] = None,
        max_samples: Optional[int] = None,
        augment_noise: bool = False,
    ) -> "SpeechCommandsTorchDataset":
        """Returns a PyTorch Dataset wrapping the requested split."""
        samples = self.load_split(split=split, max_samples=max_samples)
        return SpeechCommandsTorchDataset(
            manager=self,
            samples=samples,
            feature_extractor=feature_extractor,
            is_train=(split == "train"),
            augment_noise=augment_noise,
        )


class SpeechCommandsTorchDataset(Dataset):
    """PyTorch Dataset adapter over `SpeechCommandsDatasetManager`."""

    def __init__(
        self,
        manager: SpeechCommandsDatasetManager,
        samples: List[SpeechCommandsSample],
        feature_extractor: Optional[Any] = None,
        is_train: bool = False,
        augment_noise: bool = False,
    ):
        self.manager = manager
        self.samples = samples
        self.feature_extractor = feature_extractor
        self.is_train = is_train
        self.augment_noise = augment_noise
        self._silence_samples = [s for s in samples if s.is_silence]

    def __len__(self) -> int:
        return len(self.samples)

    def __getitem__(self, idx: int) -> Tuple[torch.Tensor, int]:
        sample = self.samples[idx]
        waveform, _ = self.manager.load_sample_audio(
            sample,
            preprocess=True,
            random_crop=self.is_train,
        )

        if self.augment_noise and self.is_train and not sample.is_silence and self._silence_samples:
            if random.random() < 0.35:
                noise_sample = random.choice(self._silence_samples)
                noise_wave, _ = self.manager.load_sample_audio(noise_sample, preprocess=True, random_crop=True)
                waveform = mix_background_noise(waveform, noise_wave, snr_db=random.uniform(8.0, 20.0))

        if self.feature_extractor is not None:
            tensor = self.feature_extractor(waveform)
        else:
            tensor = torch.from_numpy(waveform).unsqueeze(0)

        return tensor, sample.label_id
