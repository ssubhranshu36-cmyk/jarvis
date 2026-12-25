"""
JARVIS Google Speech Commands Complete Dataset Acquisition, Extraction & Validation.

Preserves exact HuggingFace repository revision:
  c68e20323c04503fcf596b512a5cd054d20c7534
and acquires both v0.01 and v0.02 (train, validation, test) archives with:
- Disk-space preflight verification
- Progress reporting
- HTTP Range resume on interrupted .part downloads
- Exponential backoff retries
- Duplicate-download prevention & gzip/tar/SHA-256 verification
- Safe path-traversal-guarded extraction
- Full WAV header, sampling rate, corruption, duplicate, and split-count validation
"""

from __future__ import annotations

import hashlib
import io
import json
import os
import shutil
import tarfile
import time
import urllib.error
import urllib.request
import wave
from dataclasses import dataclass, asdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

from backend.core.logger import logger
from backend.speech.datasets.speech_commands import (
    LABELS_V1,
    LABELS_V2,
    SILENCE,
    UNKNOWN_WORDS_V1,
    UNKNOWN_WORDS_V2,
    WORDS,
    _CITATION,
    _DL_URL,
    _LICENSE,
)

HF_DATASET_REPO = "google/speech_commands"
HF_REVISION = "c68e20323c04503fcf596b512a5cd054d20c7534"
HF_TREE_API = (
    f"https://huggingface.co/api/datasets/{HF_DATASET_REPO}/tree/{HF_REVISION}?recursive=true"
)
HF_RAW_URL = f"https://huggingface.co/datasets/{HF_DATASET_REPO}/resolve/{HF_REVISION}/{{path}}"

OFFICIAL_SPLIT_COUNTS: Dict[str, Dict[str, int]] = {
    "v0.01": {"train": 51093, "validation": 6799, "test": 3081},
    "v0.02": {"train": 84848, "validation": 9982, "test": 4890},
}

ARCHIVE_SPECS: List[Tuple[str, str, str]] = [
    ("v0.01", "train", _DL_URL.format(name="v0.01", split="train")),
    ("v0.01", "validation", _DL_URL.format(name="v0.01", split="validation")),
    ("v0.01", "test", _DL_URL.format(name="v0.01", split="test")),
    ("v0.02", "train", _DL_URL.format(name="v0.02", split="train")),
    ("v0.02", "validation", _DL_URL.format(name="v0.02", split="validation")),
    ("v0.02", "test", _DL_URL.format(name="v0.02", split="test")),
]


class InsufficientDiskSpaceError(OSError):
    """Raised when free disk space is insufficient for acquisition/extraction."""


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            chunk = f.read(1024 * 1024)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def _verify_tar_gz_integrity(tar_path: Path) -> int:
    """Streams through every tar header to confirm uncorrupted gzip/tar structure. Returns entry count."""
    count = 0
    with tarfile.open(tar_path, "r:gz") as tf:
        for _ in tf:
            count += 1
    return count


def _probe_remote_size(url: str, timeout_sec: int = 30, retries: int = 5) -> Tuple[int, bool]:
    last_err: Optional[Exception] = None
    for attempt in range(1, retries + 1):
        try:
            req = urllib.request.Request(
                url,
                method="HEAD",
                headers={"User-Agent": "JARVIS-SpeechCommands-Acquirer/1.0"},
            )
            with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
                size = int(resp.headers.get("Content-Length", "0"))
                accept_ranges = resp.headers.get("Accept-Ranges", "").lower() == "bytes"
                return size, accept_ranges
        except Exception as exc:
            last_err = exc
            logger.warning(f"[PROBE] Attempt {attempt}/{retries} failed for {url}: {exc}")
            time.sleep(min(15, 2 ** attempt))
    raise RuntimeError(f"HEAD probe failed for '{url}': {last_err}") from last_err


class SpeechCommandsAcquirer:
    """Handles full acquisition, extraction, validation, and manifest creation."""

    DEFAULT_ROOT = Path(__file__).resolve().parent.parent.parent.parent / "data" / "speech_commands"

    def __init__(self, root_dir: Optional[Path | str] = None):
        self.root_dir = Path(root_dir) if root_dir else self.DEFAULT_ROOT
        self.repo_dir = self.root_dir / "repository"
        self.archives_dir = self.root_dir / "archives"
        self.metadata_dir = self.root_dir / "metadata"

    def ensure_dirs(self) -> None:
        for d in (
            self.repo_dir,
            self.archives_dir / "v0.01",
            self.archives_dir / "v0.02",
            self.root_dir / "v0.01",
            self.root_dir / "v0.02",
            self.metadata_dir,
        ):
            d.mkdir(parents=True, exist_ok=True)

    def check_disk_space(self, min_required_bytes: int) -> Dict[str, Any]:
        """Checks available disk space on target drive before downloading or extracting."""
        self.root_dir.mkdir(parents=True, exist_ok=True)
        usage = shutil.disk_usage(self.root_dir)
        info = {
            "path": str(self.root_dir),
            "total_gb": round(usage.total / (1024 ** 3), 2),
            "used_gb": round(usage.used / (1024 ** 3), 2),
            "free_gb": round(usage.free / (1024 ** 3), 2),
            "free_bytes": usage.free,
            "required_bytes": min_required_bytes,
            "required_gb": round(min_required_bytes / (1024 ** 3), 2),
            "sufficient": usage.free >= min_required_bytes,
        }
        if not info["sufficient"]:
            raise InsufficientDiskSpaceError(
                f"Insufficient disk space at '{self.root_dir}': "
                f"{info['free_gb']} GB free, need at least {info['required_gb']} GB."
            )
        return info

    # ------------------------------------------------------------------
    # PHASE 1: DOWNLOAD HUGGINGFACE REPOSITORY FILES (EXACT REVISION)
    # ------------------------------------------------------------------
    def download_repository_files(self, force: bool = False, retries: int = 4) -> Dict[str, Any]:
        self.ensure_dirs()
        with urllib.request.urlopen(HF_TREE_API, timeout=30) as resp:
            tree_items = json.loads(resp.read().decode("utf-8"))

        file_items = [it for it in tree_items if it.get("type") == "file"]
        downloaded_files: List[Dict[str, Any]] = []

        for item in file_items:
            rel_path = item["path"]
            expected_size = int(item.get("size", 0))
            dst = self.repo_dir / rel_path
            dst.parent.mkdir(parents=True, exist_ok=True)

            if not force and dst.exists() and (expected_size == 0 or dst.stat().st_size == expected_size):
                logger.info(f"[REPO] Cached (skipping duplicate): {rel_path}")
                downloaded_files.append(
                    {
                        "path": rel_path,
                        "size_bytes": dst.stat().st_size,
                        "sha256": _sha256_file(dst),
                        "status": "cached",
                    }
                )
                continue

            url = HF_RAW_URL.format(path=rel_path)
            last_err: Optional[Exception] = None
            for attempt in range(1, retries + 1):
                try:
                    tmp = dst.with_suffix(dst.suffix + ".part")
                    with urllib.request.urlopen(url, timeout=60) as r, open(tmp, "wb") as out:
                        while True:
                            buf = r.read(1024 * 128)
                            if not buf:
                                break
                            out.write(buf)
                    actual_size = tmp.stat().st_size
                    if expected_size > 0 and actual_size != expected_size:
                        raise IOError(f"Size mismatch for {rel_path}: got {actual_size}, expected {expected_size}")
                    os.replace(tmp, dst)
                    sha = _sha256_file(dst)
                    logger.info(f"[REPO] Downloaded {rel_path} ({actual_size} bytes)")
                    downloaded_files.append(
                        {
                            "path": rel_path,
                            "size_bytes": actual_size,
                            "sha256": sha,
                            "status": "downloaded",
                        }
                    )
                    last_err = None
                    break
                except Exception as exc:
                    last_err = exc
                    logger.warning(f"[REPO] Attempt {attempt}/{retries} failed for {rel_path}: {exc}")
                    time.sleep(min(10, 2 ** (attempt - 1)))

            if last_err is not None:
                raise RuntimeError(f"Failed to download repository file '{rel_path}': {last_err}") from last_err

        return {
            "repository": HF_DATASET_REPO,
            "revision": HF_REVISION,
            "file_count": len(downloaded_files),
            "files": downloaded_files,
        }

    # ------------------------------------------------------------------
    # PHASE 2: DOWNLOAD ALL 6 AUDIO ARCHIVES WITH RESUME & RETRY
    # ------------------------------------------------------------------
    def download_all_archives(
        self,
        retries: int = 5,
        timeout_sec: int = 120,
        verify_integrity: bool = True,
    ) -> List[Dict[str, Any]]:
        self.ensure_dirs()
        results: List[Dict[str, Any]] = []

        # Preflight check: probe remaining archive sizes vs free disk space
        probed: List[Tuple[str, str, str, int, bool, Path]] = []
        remaining_needed = 0
        for version, split, url in ARCHIVE_SPECS:
            dst = self.archives_dir / version / f"{version}_{split}.tar.gz"
            expected_size, supports_ranges = _probe_remote_size(url, timeout_sec=30)
            if not (dst.exists() and dst.stat().st_size == expected_size):
                part = dst.with_suffix(".gz.part")
                already = part.stat().st_size if part.exists() else 0
                remaining_needed += max(0, expected_size - already)
            probed.append((version, split, url, expected_size, supports_ranges, dst))

        self.check_disk_space(remaining_needed + 512 * 1024 * 1024)

        for version, split, url, expected_size, supports_ranges, dst in probed:
            filename = dst.name
            if dst.exists() and dst.stat().st_size == expected_size:
                tar_entries = _verify_tar_gz_integrity(dst) if verify_integrity else -1
                logger.info(f"[ARCHIVE] Already verified & cached (skipping): {filename} ({expected_size} B)")
                results.append(
                    {
                        "version": version,
                        "split": split,
                        "url": url,
                        "path": str(dst),
                        "size_bytes": expected_size,
                        "sha256": _sha256_file(dst),
                        "tar_entries": tar_entries,
                        "status": "cached",
                    }
                )
                continue

            part_path = dst.with_suffix(".gz.part")
            last_err: Optional[Exception] = None

            for attempt in range(1, retries + 1):
                try:
                    existing_bytes = part_path.stat().st_size if part_path.exists() else 0
                    if existing_bytes > expected_size:
                        part_path.unlink(missing_ok=True)
                        existing_bytes = 0

                    headers: Dict[str, str] = {"User-Agent": "JARVIS-SpeechCommands-Acquirer/1.0"}
                    mode = "wb"
                    if existing_bytes > 0 and supports_ranges and existing_bytes < expected_size:
                        headers["Range"] = f"bytes={existing_bytes}-"
                        mode = "ab"
                        logger.info(
                            f"[ARCHIVE] Resuming {filename} from {existing_bytes / (1024**2):.2f} MB "
                            f"(attempt {attempt}/{retries})"
                        )
                    else:
                        existing_bytes = 0
                        logger.info(
                            f"[ARCHIVE] Downloading {filename} ({expected_size / (1024**2):.2f} MB) "
                            f"(attempt {attempt}/{retries})"
                        )

                    req = urllib.request.Request(url, headers=headers)
                    downloaded_now = existing_bytes
                    last_pct_logged = -1
                    t_start = time.time()

                    with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
                        status_code = getattr(resp, "status", 200)
                        if existing_bytes > 0 and status_code != 206:
                            # Server returned full file instead of partial content
                            mode = "wb"
                            downloaded_now = 0

                        with open(part_path, mode) as out:
                            while True:
                                chunk = resp.read(1024 * 512)
                                if not chunk:
                                    break
                                out.write(chunk)
                                downloaded_now += len(chunk)
                                if expected_size > 0:
                                    pct = int((downloaded_now * 100) / expected_size)
                                    if pct >= last_pct_logged + 10 or pct == 100:
                                        elapsed = max(0.1, time.time() - t_start)
                                        mbps = (downloaded_now - existing_bytes) / (1024 * 1024 * elapsed)
                                        print(
                                            f"  [{filename}] {pct:3d}% ({downloaded_now/(1024**2):.1f}/{expected_size/(1024**2):.1f} MB) @ {mbps:.1f} MB/s",
                                            flush=True,
                                        )
                                        last_pct_logged = pct

                    actual_size = part_path.stat().st_size
                    if expected_size > 0 and actual_size != expected_size:
                        raise IOError(f"Incomplete download for {filename}: got {actual_size}, expected {expected_size}")

                    os.replace(part_path, dst)
                    tar_entries = _verify_tar_gz_integrity(dst) if verify_integrity else -1
                    sha = _sha256_file(dst)
                    logger.info(f"[ARCHIVE] Verified {filename}: {actual_size} B, {tar_entries} tar entries")
                    results.append(
                        {
                            "version": version,
                            "split": split,
                            "url": url,
                            "path": str(dst),
                            "size_bytes": actual_size,
                            "sha256": sha,
                            "tar_entries": tar_entries,
                            "status": "downloaded",
                        }
                    )
                    last_err = None
                    break
                except Exception as exc:
                    last_err = exc
                    logger.warning(f"[ARCHIVE] Attempt {attempt}/{retries} failed for {filename}: {exc}")
                    time.sleep(min(20, 2 ** attempt))

            if last_err is not None:
                raise RuntimeError(f"Download failed for archive '{filename}' ({url}): {last_err}") from last_err

        return results

    # ------------------------------------------------------------------
    # PHASE 3: EXTRACT AND ORGANIZE SEPARATELY
    # ------------------------------------------------------------------
    def extract_all_archives(self, force: bool = False) -> Dict[str, Any]:
        self.ensure_dirs()
        extraction_summary: Dict[str, Dict[str, Any]] = {"v0.01": {}, "v0.02": {}}

        for version, split, _ in ARCHIVE_SPECS:
            tar_path = self.archives_dir / version / f"{version}_{split}.tar.gz"
            if not tar_path.is_file():
                raise FileNotFoundError(f"Archive missing for extraction: '{tar_path}'")

            split_dir = self.root_dir / version / split
            marker = split_dir / ".extracted_complete.json"
            if not force and marker.exists():
                prev = json.loads(marker.read_text(encoding="utf-8"))
                logger.info(f"[EXTRACT] Split {version}/{split} already extracted ({prev.get('wav_files')} wavs).")
                extraction_summary[version][split] = {**prev, "status": "already_extracted"}
                continue

            split_dir.mkdir(parents=True, exist_ok=True)
            resolved_split_dir = split_dir.resolve()
            extracted_files = 0
            extracted_wavs = 0
            t0 = time.time()

            logger.info(f"[EXTRACT] Extracting {tar_path.name} -> {split_dir} ...")
            with tarfile.open(tar_path, "r:gz") as tf:
                for member in tf.getmembers():
                    if not member.isfile():
                        continue
                    rel_clean = member.name.lstrip("./\\")
                    if not rel_clean:
                        continue
                    target = (resolved_split_dir / rel_clean).resolve()
                    if not target.is_relative_to(resolved_split_dir):
                        raise ValueError(f"Blocked unsafe tar member path: '{member.name}'")

                    target.parent.mkdir(parents=True, exist_ok=True)
                    src_f = tf.extractfile(member)
                    if src_f is None:
                        continue
                    with src_f, open(target, "wb") as dst_f:
                        shutil.copyfileobj(src_f, dst_f, length=65536)

                    extracted_files += 1
                    if rel_clean.lower().endswith(".wav"):
                        extracted_wavs += 1

            info = {
                "archive": tar_path.name,
                "target_dir": str(split_dir),
                "extracted_files": extracted_files,
                "wav_files": extracted_wavs,
                "elapsed_seconds": round(time.time() - t0, 2),
                "extracted_at": datetime.now(timezone.utc).isoformat(),
            }
            marker.write_text(json.dumps(info, indent=2), encoding="utf-8")
            extraction_summary[version][split] = {**info, "status": "extracted"}
            logger.info(f"[EXTRACT] Completed {version}/{split}: {extracted_wavs} WAV files in {info['elapsed_seconds']}s")

        report_path = self.metadata_dir / "extraction_report.json"
        report_path.write_text(json.dumps(extraction_summary, indent=2), encoding="utf-8")
        return extraction_summary

    # ------------------------------------------------------------------
    # PHASE 4: VALIDATE EVERY SPLIT & WRITE METADATA
    # ------------------------------------------------------------------
    def validate_all_splits(self, deep_wav_check: bool = True) -> Dict[str, Any]:
        """
        Validates every split for both v0.01 and v0.02:
        - Checks archive existence
        - Checks extracted WAV readability, sample rate (16 kHz), channels, bit depth
        - Detects empty/corrupted WAVs and duplicate filenames/hashes
        - Compares observed split counts against official documented split counts
        """
        self.ensure_dirs()
        validation_report: Dict[str, Any] = {
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "repository": HF_DATASET_REPO,
            "revision": HF_REVISION,
            "versions": {},
            "cross_split_leakage": {},
        }

        for version in ("v0.01", "v0.02"):
            ver_report: Dict[str, Any] = {"splits": {}, "total_wavs": 0}
            split_file_sets: Dict[str, set] = {}

            for split in ("train", "validation", "test"):
                tar_path = self.archives_dir / version / f"{version}_{split}.tar.gz"
                split_dir = self.root_dir / version / split

                if not split_dir.is_dir():
                    raise FileNotFoundError(f"Extracted split directory missing: '{split_dir}'")

                wav_paths = sorted(split_dir.rglob("*.wav"))
                class_counts: Dict[str, int] = {}
                sample_rates: Dict[int, int] = {}
                corrupted: List[Dict[str, str]] = []
                empty_files: List[str] = []
                non_16k_files: List[Dict[str, Any]] = []
                seen_hashes: Dict[str, str] = {}
                duplicate_audio_hashes: List[Dict[str, str]] = []
                rel_set = set()

                for wp in wav_paths:
                    rel = wp.relative_to(split_dir).as_posix()
                    rel_set.add(rel)
                    label = rel.split("/")[0] if "/" in rel else "_root_"
                    class_counts[label] = class_counts.get(label, 0) + 1

                    f_size = wp.stat().st_size
                    if f_size == 0:
                        empty_files.append(rel)
                        continue

                    if deep_wav_check:
                        try:
                            raw = wp.read_bytes()
                            with wave.open(io.BytesIO(raw), "rb") as wf:
                                sr = wf.getframerate()
                                nframes = wf.getnframes()
                                ch = wf.getnchannels()
                                sw = wf.getsampwidth()
                            sample_rates[sr] = sample_rates.get(sr, 0) + 1
                            if nframes <= 0:
                                empty_files.append(rel)
                            if sr != 16000 or ch != 1 or sw != 2:
                                non_16k_files.append({"file": rel, "sr": sr, "channels": ch, "sampwidth": sw})

                            h = hashlib.md5(raw).hexdigest()
                            if h in seen_hashes:
                                duplicate_audio_hashes.append({"file": rel, "duplicate_of": seen_hashes[h]})
                            else:
                                seen_hashes[h] = rel
                        except Exception as exc:
                            corrupted.append({"file": rel, "error": str(exc)})

                split_file_sets[split] = rel_set
                official_count = OFFICIAL_SPLIT_COUNTS[version][split]
                actual_count = len(wav_paths)
                diff = actual_count - official_count

                ver_report["splits"][split] = {
                    "archive_exists": tar_path.is_file(),
                    "archive_size_bytes": tar_path.stat().st_size if tar_path.is_file() else 0,
                    "extracted_dir": str(split_dir),
                    "wav_count": actual_count,
                    "official_documented_count": official_count,
                    "count_difference": diff,
                    "matches_official_count": diff == 0,
                    "class_count": len(class_counts),
                    "classes": dict(sorted(class_counts.items())),
                    "sample_rates": sample_rates,
                    "non_16k_count": len(non_16k_files),
                    "non_16k_examples": non_16k_files[:10],
                    "empty_count": len(empty_files),
                    "empty_examples": empty_files[:10],
                    "corrupted_count": len(corrupted),
                    "corrupted_examples": corrupted[:10],
                    "intra_split_duplicate_content_count": len(duplicate_audio_hashes),
                    "intra_split_duplicate_examples": duplicate_audio_hashes[:10],
                }
                ver_report["total_wavs"] += actual_count

            # Verify split separation (zero relative path overlap across train/validation/test)
            tv_overlap = len(split_file_sets["train"] & split_file_sets["validation"])
            tt_overlap = len(split_file_sets["train"] & split_file_sets["test"])
            vt_overlap = len(split_file_sets["validation"] & split_file_sets["test"])
            validation_report["cross_split_leakage"][version] = {
                "train_val_path_overlap": tv_overlap,
                "train_test_path_overlap": tt_overlap,
                "val_test_path_overlap": vt_overlap,
                "strictly_separate": (tv_overlap == 0 and tt_overlap == 0 and vt_overlap == 0),
            }
            validation_report["versions"][version] = ver_report

        # Write labels.json and dataset_manifest.json
        labels_payload = {
            "core_commands": WORDS,
            "unknown_label": "_unknown_",
            "silence_label": SILENCE,
            "v0.01": {
                "unknown_words": UNKNOWN_WORDS_V1,
                "full_labels": LABELS_V1,
                "num_classes_full": len(LABELS_V1),
                "num_classes_standard": 12,
            },
            "v0.02": {
                "unknown_words": UNKNOWN_WORDS_V2,
                "full_labels": LABELS_V2,
                "num_classes_full": len(LABELS_V2),
                "num_classes_standard": 12,
            },
        }
        (self.metadata_dir / "labels.json").write_text(json.dumps(labels_payload, indent=2), encoding="utf-8")

        manifest = {
            "project": "JARVIS",
            "dataset": "Google Speech Commands",
            "source_repository": f"https://huggingface.co/datasets/{HF_DATASET_REPO}/tree/{HF_REVISION}",
            "revision": HF_REVISION,
            "license": _LICENSE,
            "citation": _CITATION.strip(),
            "english_only": True,
            "validation": validation_report,
        }
        (self.metadata_dir / "dataset_manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
        return manifest
