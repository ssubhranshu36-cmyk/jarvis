"""
JARVIS Mozilla Common Voice 7.0 Single Word Target Segment Integration.

Dataset ID:
    cmkzhp64p00wlno07elrmt20y
Source:
    https://mozilladatacollective.com/datasets/cmkzhp64p00wlno07elrmt20y
License:
    Creative Commons Zero v1.0 Universal (CC0-1.0)

Important constraints:
- Uses official Mozilla Data Collective SDK (`datacollective`: `get_dataset_details`,
  `download_dataset(..., extract=True)`).
- Never bypasses authentication, terms acceptance, or access restrictions.
- Preserves original downloaded archive and extracted dataset files unaltered.
- Respects Common Voice's prohibition on speaker identification (never indexes or
  persists speaker/client identifiers in inventories or metadata).
- Kept strictly separate from Google Speech Commands, general conversational ASR,
  TTS, and the JARVIS AI Brain.
"""

from __future__ import annotations

import csv
import hashlib
import io
import json
import os
import shutil
from collections import defaultdict
from dataclasses import dataclass, asdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np

from backend.core.config import settings
from backend.core.logger import logger
from backend.speech.datasets.loader import (
    TARGET_SAMPLE_RATE,
    decode_wav_bytes,
    resample_linear,
)

try:
    import av  # PyAV bundles FFmpeg MP3 codecs locally without requiring system ffmpeg.exe

    HAS_PYAV = True
except ImportError:
    av = None
    HAS_PYAV = False

try:
    import datacollective as dc

    HAS_DATACOLLECTIVE = True
except ImportError:
    dc = None
    HAS_DATACOLLECTIVE = False


COMMON_VOICE_DATASET_ID = "cmkzhp64p00wlno07elrmt20y"
COMMON_VOICE_DATASET_URL = f"https://mozilladatacollective.com/datasets/{COMMON_VOICE_DATASET_ID}"
COMMON_VOICE_DEFAULT_ARCHIVE = "common-voice-7-0-single-word-target-segm-2ba5e0aa.tar.gz"
COMMON_VOICE_DEFAULT_BYTES = 3766437719  # ~3.51 GB reported by MDC
COMMON_VOICE_LICENSE = "CC0-1.0"

KNOWN_SPLITS = ("train", "dev", "validation", "test", "validated", "invalidated", "other")


class CommonVoiceError(RuntimeError):
    """Base error for Common Voice dataset operations."""


class CommonVoiceAuthError(CommonVoiceError):
    """Raised when MDC_API_KEY is missing/invalid or dataset terms were not accepted."""


class CommonVoiceDiskSpaceError(CommonVoiceError):
    """Raised when free disk space is insufficient for download/extraction."""


class CommonVoiceAudioDecodeError(CommonVoiceError):
    """Raised when an MP3 or WAV recording cannot be decoded cleanly."""


@dataclass
class CommonVoiceClipRecord:
    """Single validated audio/transcript record (speaker/client_id intentionally omitted)."""

    language: str
    split: str
    clip_rel_path: str
    audio_path: str
    transcript: str
    tsv_source: str
    file_size_bytes: int
    duration_sec: Optional[float] = None


def decode_mp3_bytes(raw_bytes: bytes, target_sr: int = TARGET_SAMPLE_RATE) -> Tuple[np.ndarray, int, float]:
    """
    Decodes raw MP3 (or container) bytes via PyAV into mono float32 waveform resampled to `target_sr`.
    Returns `(waveform, sample_rate, duration_sec)`.
    """
    if not raw_bytes:
        raise CommonVoiceAudioDecodeError("Empty audio buffer.")
    if not HAS_PYAV:
        raise CommonVoiceAudioDecodeError(
            "PyAV (`av`) is required to decode MP3 recordings. Install with `pip install av`."
        )

    try:
        chunks: List[np.ndarray] = []
        src_sr: Optional[int] = None
        with av.open(io.BytesIO(raw_bytes), mode="r") as container:
            audio_streams = [s for s in container.streams if s.type == "audio"]
            if not audio_streams:
                raise CommonVoiceAudioDecodeError("Container contains no audio stream.")
            stream = audio_streams[0]
            src_sr = int(stream.rate or target_sr)

            for frame in container.decode(audio=0):
                arr = frame.to_ndarray()
                # av audio ndarray shapes: (channels, samples) for planar or (1, channels * samples) / (samples, channels)
                if arr.ndim == 2:
                    if frame.format.is_planar:
                        mono = arr.astype(np.float32).mean(axis=0)
                    else:
                        channels = max(1, len(frame.layout.channels))
                        if arr.shape[0] == 1 and channels > 1:
                            reshaped = arr.reshape(-1, channels)
                            mono = reshaped.astype(np.float32).mean(axis=1)
                        elif arr.shape[0] == channels and arr.shape[1] != channels:
                            mono = arr.astype(np.float32).mean(axis=0)
                        else:
                            mono = arr.astype(np.float32).mean(axis=1)
                else:
                    mono = arr.astype(np.float32).reshape(-1)

                # Normalize integer PCM ranges when frame dtype is integer
                if np.issubdtype(arr.dtype, np.signedinteger):
                    info = np.iinfo(arr.dtype)
                    mono = mono / float(max(abs(info.min), info.max))
                elif np.issubdtype(arr.dtype, np.unsignedinteger):
                    info = np.iinfo(arr.dtype)
                    mid = float(info.max + 1) / 2.0
                    mono = (mono - mid) / mid

                if mono.size > 0:
                    chunks.append(mono.astype(np.float32))

        if not chunks:
            raise CommonVoiceAudioDecodeError("Decoded 0 audio samples from MP3.")

        waveform = np.concatenate(chunks).astype(np.float32)
        if waveform.size == 0:
            raise CommonVoiceAudioDecodeError("Decoded empty waveform from MP3.")

        orig_sr = src_sr or target_sr
        duration_sec = float(waveform.size) / float(orig_sr)
        if orig_sr != target_sr:
            waveform = resample_linear(waveform, orig_sr=orig_sr, target_sr=target_sr)
        return np.clip(waveform, -1.0, 1.0).astype(np.float32), target_sr, duration_sec
    except CommonVoiceAudioDecodeError:
        raise
    except Exception as exc:
        raise CommonVoiceAudioDecodeError(f"Failed to decode MP3 bytes: {exc}") from exc


def decode_common_voice_audio(path: Path | str, target_sr: int = TARGET_SAMPLE_RATE) -> Tuple[np.ndarray, int, float]:
    """Decodes `.mp3` (via PyAV) or `.wav` (via stdlib wave fallback) into normalized mono float32 audio."""
    p = Path(path)
    if not p.is_file():
        raise CommonVoiceAudioDecodeError(f"Audio file does not exist: '{p}'")
    raw = p.read_bytes()
    if p.suffix.lower() == ".wav":
        wav, sr = decode_wav_bytes(raw, target_sr=target_sr)
        return wav, sr, float(wav.size) / float(sr)
    return decode_mp3_bytes(raw, target_sr=target_sr)


def probe_mp3_duration_and_validity(path: Path) -> Tuple[bool, float, Optional[str]]:
    """
    Verifies audio file header/frames and computes duration without retaining PCM buffers.
    Returns `(is_valid, duration_sec, error_message)`.
    """
    try:
        if not path.is_file() or path.stat().st_size == 0:
            return False, 0.0, "zero_byte_or_missing"

        if path.suffix.lower() == ".wav":
            wav, sr = decode_wav_bytes(path.read_bytes(), target_sr=TARGET_SAMPLE_RATE)
            return True, float(wav.size) / float(sr), None

        if not HAS_PYAV:
            return False, 0.0, "pyav_not_installed"

        with av.open(str(path), mode="r") as container:
            audio_streams = [s for s in container.streams if s.type == "audio"]
            if not audio_streams:
                return False, 0.0, "no_audio_stream"
            stream = audio_streams[0]

            decoded_frames = 0
            decoded_samples = 0
            src_sr = int(stream.rate or TARGET_SAMPLE_RATE)
            for frame in container.decode(audio=0):
                decoded_frames += 1
                decoded_samples += int(frame.samples)
            if decoded_frames == 0 or decoded_samples == 0:
                return False, 0.0, "empty_decoded_audio"

            if container.duration and container.duration > 0:
                dur = float(container.duration) / 1_000_000.0
            else:
                dur = float(decoded_samples) / float(src_sr)
            return True, dur, None
    except Exception as exc:
        return False, 0.0, str(exc)


class CommonVoiceManager:
    """
    Manages acquisition preflight, resumable Mozilla Data Collective SDK download/extraction,
    CC0-1.0 attribution preservation, and full dataset inventory inspection.
    """

    DEFAULT_ROOT = Path(settings.COMMON_VOICE_DATA_DIR)

    def __init__(
        self,
        root_dir: Optional[Path | str] = None,
        dataset_id: str = COMMON_VOICE_DATASET_ID,
    ):
        self.root_dir = Path(root_dir) if root_dir else self.DEFAULT_ROOT
        self.dataset_id = dataset_id
        self.metadata_dir = self.root_dir / "metadata"

    def ensure_dirs(self) -> None:
        self.root_dir.mkdir(parents=True, exist_ok=True)
        self.metadata_dir.mkdir(parents=True, exist_ok=True)

    def find_local_archive(self) -> Optional[Path]:
        if not self.root_dir.exists():
            return None
        for pattern in ("*.tar.gz", "*.tgz", "*.zip"):
            matches = sorted(self.root_dir.glob(pattern))
            if matches:
                return matches[0]
        return None

    def find_extracted_dir(self) -> Optional[Path]:
        """Finds an already extracted dataset directory inside `root_dir` (ignoring `metadata/`)."""
        if not self.root_dir.exists():
            return None
        candidates = [
            p
            for p in sorted(self.root_dir.iterdir())
            if p.is_dir() and p.name != "metadata" and not p.name.startswith(".")
        ]
        for cand in candidates:
            if any(cand.rglob("*.tsv")) or any(cand.rglob("*.mp3")) or any(cand.rglob("*.wav")):
                return cand
        return None

    def check_api_key_configured(self) -> bool:
        """Checks whether `MDC_API_KEY` is present in environment without exposing its secret value."""
        val = os.environ.get("MDC_API_KEY", "").strip()
        return len(val) > 0

    def get_remote_details(self) -> Dict[str, Any]:
        """Queries public MDC metadata via `datacollective.get_dataset_details()`."""
        if not HAS_DATACOLLECTIVE:
            raise CommonVoiceError(
                "Mozilla Data Collective SDK (`datacollective`) is not installed. "
                "Install with: pip install datacollective"
            )
        details = dc.get_dataset_details(self.dataset_id)
        if hasattr(details, "model_dump"):
            return details.model_dump()
        return dict(details)

    def write_license_notice(self) -> Path:
        """Writes CC0-1.0 attribution & ethical usage notice inside `metadata/`."""
        self.ensure_dirs()
        notice_path = self.metadata_dir / "ATTRIBUTION_CC0_1_0.md"
        content = (
            "# Common Voice 7.0 - Single Word Target Segment\n\n"
            f"- **Dataset ID:** `{self.dataset_id}`\n"
            f"- **Source URL:** {COMMON_VOICE_DATASET_URL}\n"
            "- **Provider:** Mozilla Common Voice (Mozilla Data Collective)\n"
            "- **License:** Creative Commons Zero v1.0 Universal (`CC0-1.0`)\n\n"
            "## Usage & Ethical Restrictions Observed by JARVIS\n"
            "1. Original archive and extracted dataset files are preserved unmodified.\n"
            "2. Speaker identification is strictly prohibited: speaker/client identifiers (`client_id`) "
            "are omitted from JARVIS inventories, embeddings, and prediction outputs.\n"
            "3. This dataset is stored locally under `.gitignore` and is not re-hosted or redistributed.\n"
        )
        notice_path.write_text(content, encoding="utf-8")
        return notice_path

    def preflight_check(self, check_remote: bool = True) -> Dict[str, Any]:
        """
        Verifies local dataset status, disk space, MDC_API_KEY presence, and public MDC metadata
        before attempting any download.
        """
        self.ensure_dirs()
        archive_path = self.find_local_archive()
        extracted_dir = self.find_extracted_dir()
        partial_checksums = sorted(str(p) for p in self.root_dir.glob("*.checksum"))

        remote_details: Optional[Dict[str, Any]] = None
        remote_error: Optional[str] = None
        expected_bytes = COMMON_VOICE_DEFAULT_BYTES

        if check_remote and HAS_DATACOLLECTIVE:
            try:
                remote_details = self.get_remote_details()
                expected_bytes = int(remote_details.get("sizeBytes") or COMMON_VOICE_DEFAULT_BYTES)
            except Exception as exc:
                remote_error = str(exc)

        usage = shutil.disk_usage(self.root_dir)
        # Need ~2.15x archive size when archive does not yet exist on disk,
        # or ~1.2x archive size if archive is already present and only extraction remains.
        if extracted_dir is not None:
            min_required_bytes = 0
        elif archive_path is not None:
            min_required_bytes = int(expected_bytes * 1.2)
        else:
            min_required_bytes = int(expected_bytes * 2.15)

        key_configured = self.check_api_key_configured()
        disk_ok = usage.free >= min_required_bytes

        missing_requirements: List[str] = []
        if not HAS_DATACOLLECTIVE:
            missing_requirements.append("Install official SDK: pip install datacollective")
        if extracted_dir is None and not key_configured:
            missing_requirements.append(
                "Configure MDC_API_KEY from https://mozilladatacollective.com/profile (API Keys) "
                "and accept terms at https://mozilladatacollective.com/datasets/cmkzhp64p00wlno07elrmt20y"
            )
        if not disk_ok:
            missing_requirements.append(
                f"Insufficient disk space at '{self.root_dir}': "
                f"{usage.free / (1024**3):.2f} GB free, need at least {min_required_bytes / (1024**3):.2f} GB"
            )

        return {
            "dataset_id": self.dataset_id,
            "dataset_url": COMMON_VOICE_DATASET_URL,
            "sdk_installed": HAS_DATACOLLECTIVE,
            "pyav_installed": HAS_PYAV,
            "root_dir": str(self.root_dir),
            "already_downloaded": archive_path is not None,
            "archive_path": str(archive_path) if archive_path else None,
            "archive_size_bytes": archive_path.stat().st_size if archive_path else 0,
            "already_extracted": extracted_dir is not None,
            "extracted_dir": str(extracted_dir) if extracted_dir else None,
            "resumable_checksum_files": partial_checksums,
            "mdc_api_key_configured": key_configured,
            "terms_acceptance_status": (
                "verified_by_existing_local_dataset"
                if extracted_dir is not None
                else ("requires_authenticated_download_probe" if key_configured else "blocked_missing_mdc_api_key")
            ),
            "disk_space": {
                "free_bytes": usage.free,
                "free_gb": round(usage.free / (1024 ** 3), 2),
                "required_bytes": min_required_bytes,
                "required_gb": round(min_required_bytes / (1024 ** 3), 2),
                "sufficient": disk_ok,
            },
            "remote_details": remote_details,
            "remote_error": remote_error,
            "ready_to_download": len(missing_requirements) == 0 and extracted_dir is None,
            "missing_requirements": missing_requirements,
        }

    def download_and_extract(
        self,
        overwrite_existing: bool = False,
        overwrite_extracted: bool = False,
        max_download_attempts: int = 3,
    ) -> Dict[str, Any]:
        """
        Executes preflight checks and invokes official `datacollective.download_dataset(..., extract=True)`.
        Prevents duplicate download/extraction unless explicitly forced.
        """
        pre = self.preflight_check(check_remote=True)
        self.write_license_notice()

        if pre["already_extracted"] and not overwrite_existing and not overwrite_extracted:
            logger.info(f"[COMMON_VOICE] Already extracted at '{pre['extracted_dir']}'; skipping duplicate work.")
            return {
                "status": "already_extracted",
                "dataset_id": self.dataset_id,
                "archive_path": pre["archive_path"],
                "extracted_dir": pre["extracted_dir"],
                "preflight": pre,
            }

        if not pre["sdk_installed"]:
            raise CommonVoiceError("`datacollective` package is not installed.")
        if not pre["disk_space"]["sufficient"]:
            raise CommonVoiceDiskSpaceError(
                f"Insufficient disk space at '{self.root_dir}': "
                f"{pre['disk_space']['free_gb']} GB free, require {pre['disk_space']['required_gb']} GB."
            )
        if not pre["mdc_api_key_configured"]:
            raise CommonVoiceAuthError(
                "MDC_API_KEY is not configured. Required steps:\n"
                "1. Sign in to Mozilla Data Collective: https://mozilladatacollective.com\n"
                "2. Open the dataset page and accept its CC0-1.0 terms/agreement: "
                f"{COMMON_VOICE_DATASET_URL}\n"
                "3. Generate an API key in your MDC profile settings.\n"
                "4. Set MDC_API_KEY in PowerShell (`$env:MDC_API_KEY = '<your_key>'`) or in gitignored `backend/.env`.\n"
                "5. Re-run `python -m backend.speech.common_voice_cli acquire`."
            )

        try:
            extracted_path = dc.download_dataset(
                dataset_id=self.dataset_id,
                download_directory=str(self.root_dir),
                show_progress=True,
                overwrite_existing=overwrite_existing,
                enable_logging=True,
                extract=True,
                overwrite_extracted=overwrite_extracted,
                max_download_attempts=max_download_attempts,
            )
        except Exception as exc:
            msg = str(exc)
            exc_name = type(exc).__name__
            if isinstance(exc, PermissionError) or "403" in msg or "Authentication" in exc_name or "401" in msg:
                raise CommonVoiceAuthError(
                    f"Mozilla Data Collective rejected access ({exc_name}: {msg}). "
                    f"Ensure your MDC_API_KEY is valid, your MDC profile is complete, and you have "
                    f"explicitly accepted the dataset terms at {COMMON_VOICE_DATASET_URL}."
                ) from exc
            raise CommonVoiceError(f"Common Voice download/extraction failed ({exc_name}): {msg}") from exc

        return {
            "status": "downloaded_and_extracted",
            "dataset_id": self.dataset_id,
            "extracted_dir": str(extracted_path),
            "archive_path": str(self.find_local_archive() or ""),
            "preflight": pre,
        }


def _infer_split_name(tsv_path: Path) -> str:
    stem = tsv_path.stem.lower()
    for sp in KNOWN_SPLITS:
        if sp in stem:
            return sp
    return stem


def _infer_language_from_path(file_path: Path, dataset_root: Path) -> str:
    """
    Infers ISO/CommonVoice language identifier from relative directory hierarchy when TSV
    rows do not specify `locale` (e.g. `cv-corpus-7.0-.../en/validated.tsv` or `or/clips/foo.mp3`).
    """
    rel_parts = file_path.relative_to(dataset_root).parts
    for part in rel_parts[:-1]:
        lower = part.lower()
        if lower in ("clips", "audio", "data") or lower.startswith("cv-corpus"):
            continue
        if 2 <= len(lower) <= 8 and all(c.isalpha() or c == "-" for c in lower):
            return lower
    return "unknown"


class CommonVoiceInspector:
    """
    Scans extracted Common Voice 7.0 Single Word files (`*.tsv` + `*.mp3`/`*.wav`),
    verifies audio integrity & durations, detects missing metadata and duplicates,
    and generates `metadata/dataset_inventory.json`.
    """

    def __init__(self, root_dir: Optional[Path | str] = None):
        self.manager = CommonVoiceManager(root_dir=root_dir)
        self.root_dir = self.manager.root_dir
        self.metadata_dir = self.manager.metadata_dir

    def collect_records(
        self,
        check_audio: bool = True,
        compute_hashes: bool = True,
    ) -> Tuple[List[CommonVoiceClipRecord], Dict[str, Any]]:
        extracted_dir = self.manager.find_extracted_dir()
        if extracted_dir is None:
            raise CommonVoiceError(
                f"No extracted Common Voice dataset found under '{self.root_dir}'. "
                "Acquire and extract the dataset first."
            )

        tsv_files = sorted(extracted_dir.rglob("*.tsv"))
        audio_files = sorted(
            [p for p in extracted_dir.rglob("*") if p.is_file() and p.suffix.lower() in (".mp3", ".wav")]
        )

        # Index audio files by lowercase path string & basename under each language folder
        audio_by_abs: Dict[Path, Tuple[int, Optional[str], bool, float, Optional[str]]] = {}
        lang_clips_lookup: Dict[str, Path] = {}
        all_audio_rel_lookup: Dict[str, Path] = {}

        for af in audio_files:
            rel_str = af.relative_to(extracted_dir).as_posix().lower()
            all_audio_rel_lookup[rel_str] = af
            if af.parent.name.lower() == "clips":
                lang_key = af.parent.parent.name.lower()
                lang_clips_lookup[f"{lang_key}/{af.name.lower()}"] = af
            lang_clips_lookup[af.name.lower()] = lang_clips_lookup.get(af.name.lower(), af)

        records: List[CommonVoiceClipRecord] = []
        referenced_audio: set[Path] = set()
        missing_audio_files: List[Dict[str, str]] = []
        missing_transcripts: List[Dict[str, str]] = []
        corrupted_files: List[Dict[str, str]] = []
        duplicate_files: List[Dict[str, str]] = []
        seen_hashes: Dict[str, str] = {}

        lang_stats: Dict[str, Dict[str, Any]] = defaultdict(
            lambda: {
                "language": "",
                "audio_recordings": 0,
                "transcripts": 0,
                "total_duration_sec": 0.0,
                "total_duration_hours": 0.0,
                "storage_bytes": 0,
                "corrupted_files": 0,
                "missing_metadata": 0,
                "missing_audio_files": 0,
                "splits": set(),
                "unique_words": set(),
            }
        )

        def inspect_audio_once(af: Path, lang: str) -> Tuple[int, float, bool]:
            resolved = af.resolve()
            if resolved in audio_by_abs:
                fsize, _, is_ok, dur, _ = audio_by_abs[resolved]
                return fsize, dur, is_ok

            fsize = af.stat().st_size
            file_hash: Optional[str] = None
            if compute_hashes and fsize > 0:
                h = hashlib.md5()
                with open(af, "rb") as fh:
                    for chunk in iter(lambda: fh.read(65536), b""):
                        h.update(chunk)
                file_hash = h.hexdigest()
                rel_p = af.relative_to(extracted_dir).as_posix()
                if file_hash in seen_hashes:
                    duplicate_files.append(
                        {"file": rel_p, "duplicate_of": seen_hashes[file_hash], "language": lang}
                    )
                else:
                    seen_hashes[file_hash] = rel_p

            if check_audio:
                is_ok, dur, err = probe_mp3_duration_and_validity(af)
                if not is_ok:
                    corrupted_files.append(
                        {
                            "file": af.relative_to(extracted_dir).as_posix(),
                            "language": lang,
                            "error": err or "decode_failed",
                        }
                    )
            else:
                is_ok, dur = fsize > 0, 0.0

            audio_by_abs[resolved] = (fsize, file_hash, is_ok, dur, None)
            ls = lang_stats[lang]
            ls["language"] = lang
            ls["audio_recordings"] += 1
            ls["storage_bytes"] += fsize
            ls["total_duration_sec"] += dur
            if not is_ok:
                ls["corrupted_files"] += 1
            return fsize, dur, is_ok

        # Track counted TSV sentences per (lang, audio_path) to avoid double counting splits while checking splits cleanly
        for tsv_path in tsv_files:
            inferred_lang = _infer_language_from_path(tsv_path, extracted_dir)
            split_name = _infer_split_name(tsv_path)
            tsv_dir = tsv_path.parent
            tsv_rel = tsv_path.relative_to(extracted_dir).as_posix()

            with open(tsv_path, "r", encoding="utf-8", errors="replace", newline="") as fh:
                reader = csv.DictReader(fh, delimiter="\t")
                if not reader.fieldnames:
                    continue
                for row_idx, row in enumerate(reader, start=1):
                    # Explicitly ignore client_id / speaker identity fields
                    clip_name = (row.get("path") or "").strip()
                    sentence = (row.get("sentence") or row.get("text") or "").strip()
                    lang = (row.get("locale") or inferred_lang or "unknown").strip().lower()

                    ls = lang_stats[lang]
                    ls["language"] = lang
                    ls["splits"].add(split_name)

                    if not clip_name:
                        missing_transcripts.append(
                            {"tsv": tsv_rel, "row": str(row_idx), "reason": "missing_path_column"}
                        )
                        ls["missing_metadata"] += 1
                        continue

                    if sentence:
                        ls["transcripts"] += 1
                        ls["unique_words"].add(sentence.lower())
                    else:
                        missing_transcripts.append(
                            {"tsv": tsv_rel, "clip": clip_name, "reason": "empty_sentence"}
                        )
                        ls["missing_metadata"] += 1

                    # Resolve actual MP3/WAV file relative to TSV dir or clips/ subdir
                    cand_paths = [
                        tsv_dir / clip_name,
                        tsv_dir / "clips" / clip_name,
                        extracted_dir / clip_name,
                    ]
                    resolved_audio: Optional[Path] = None
                    for cp in cand_paths:
                        if cp.is_file():
                            resolved_audio = cp
                            break
                    if resolved_audio is None:
                        resolved_audio = (
                            lang_clips_lookup.get(f"{lang}/{Path(clip_name).name.lower()}")
                            or all_audio_rel_lookup.get(clip_name.lower())
                        )

                    if resolved_audio is None or not resolved_audio.is_file():
                        missing_audio_files.append(
                            {"tsv": tsv_rel, "clip": clip_name, "language": lang}
                        )
                        ls["missing_audio_files"] += 1
                        continue

                    referenced_audio.add(resolved_audio.resolve())
                    fsize, dur, _ = inspect_audio_once(resolved_audio, lang)
                    records.append(
                        CommonVoiceClipRecord(
                            language=lang,
                            split=split_name,
                            clip_rel_path=clip_name,
                            audio_path=str(resolved_audio),
                            transcript=sentence,
                            tsv_source=tsv_rel,
                            file_size_bytes=fsize,
                            duration_sec=round(dur, 4),
                        )
                    )

        # Report any extracted audio files that lack TSV metadata
        unindexed_audio: List[Dict[str, str]] = []
        for af in audio_files:
            if af.resolve() not in referenced_audio:
                lang = _infer_language_from_path(af, extracted_dir)
                inspect_audio_once(af, lang)
                lang_stats[lang]["missing_metadata"] += 1
                unindexed_audio.append(
                    {"file": af.relative_to(extracted_dir).as_posix(), "language": lang}
                )

        languages_summary: Dict[str, Any] = {}
        for lang, ls in sorted(lang_stats.items()):
            dur_s = round(ls["total_duration_sec"], 3)
            languages_summary[lang] = {
                "language": lang,
                "audio_recordings": ls["audio_recordings"],
                "transcripts": ls["transcripts"],
                "total_duration_sec": dur_s,
                "total_duration_hours": round(dur_s / 3600.0, 4),
                "storage_bytes": ls["storage_bytes"],
                "storage_mb": round(ls["storage_bytes"] / (1024 ** 2), 2),
                "corrupted_files": ls["corrupted_files"],
                "missing_metadata": ls["missing_metadata"],
                "missing_audio_files": ls["missing_audio_files"],
                "splits": sorted(ls["splits"]),
                "unique_word_count": len(ls["unique_words"]),
                "sample_words": sorted(ls["unique_words"])[:25],
            }

        odia_keys = [k for k in languages_summary if k in ("or", "or-in", "odia")]
        english_keys = [k for k in languages_summary if k == "en" or k.startswith("en-")]
        hindi_keys = [k for k in languages_summary if k == "hi" or k.startswith("hi-")]

        total_storage_bytes = sum(f.stat().st_size for f in extracted_dir.rglob("*") if f.is_file())
        archive_path = self.manager.find_local_archive()
        archive_bytes = archive_path.stat().st_size if archive_path else 0

        inventory = {
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "dataset_id": self.manager.dataset_id,
            "license": COMMON_VOICE_LICENSE,
            "speaker_identification_prohibited": True,
            "extracted_dir": str(extracted_dir),
            "tsv_file_count": len(tsv_files),
            "tsv_files": [p.relative_to(extracted_dir).as_posix() for p in tsv_files[:100]],
            "total_audio_files": len(audio_files),
            "total_indexed_records": len(records),
            "total_duration_sec": round(sum(v["total_duration_sec"] for v in languages_summary.values()), 3),
            "total_duration_hours": round(sum(v["total_duration_hours"] for v in languages_summary.values()), 4),
            "extracted_storage_bytes": total_storage_bytes,
            "archive_storage_bytes": archive_bytes,
            "combined_storage_bytes": total_storage_bytes + archive_bytes,
            "combined_storage_gb": round((total_storage_bytes + archive_bytes) / (1024 ** 3), 3),
            "languages_detected": sorted(languages_summary.keys()),
            "odia_available": len(odia_keys) > 0,
            "odia_languages": {k: languages_summary[k] for k in odia_keys},
            "english_available": len(english_keys) > 0,
            "english_languages": {k: languages_summary[k] for k in english_keys},
            "hindi_available": len(hindi_keys) > 0,
            "hindi_languages": {k: languages_summary[k] for k in hindi_keys},
            "by_language": languages_summary,
            "validation": {
                "corrupted_count": len(corrupted_files),
                "corrupted_examples": corrupted_files[:25],
                "missing_audio_count": len(missing_audio_files),
                "missing_audio_examples": missing_audio_files[:25],
                "missing_metadata_count": len(missing_transcripts) + len(unindexed_audio),
                "missing_transcript_rows": missing_transcripts[:25],
                "unindexed_audio_examples": unindexed_audio[:25],
                "duplicate_audio_count": len(duplicate_files),
                "duplicate_audio_examples": duplicate_files[:25],
            },
        }
        return records, inventory

    def generate_inventory(self, check_audio: bool = True, compute_hashes: bool = True) -> Dict[str, Any]:
        self.manager.ensure_dirs()
        self.manager.write_license_notice()
        _, inventory = self.collect_records(check_audio=check_audio, compute_hashes=compute_hashes)
        out_path = self.metadata_dir / "dataset_inventory.json"
        out_path.write_text(json.dumps(inventory, indent=2, ensure_ascii=False), encoding="utf-8")
        logger.info(
            f"[COMMON_VOICE] Generated inventory at '{out_path}': "
            f"{len(inventory['languages_detected'])} languages, {inventory['total_audio_files']} audio files."
        )
        return inventory
