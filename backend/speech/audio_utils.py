"""
JARVIS Shared Audio Decoding & Waveform Preprocessing Utilities.

Pure NumPy + stdlib `wave` utilities used by inference, datasets, and training
without requiring dataset builders or training modules at runtime.
"""

from __future__ import annotations

import io
import random
import wave
from pathlib import Path
from typing import Tuple

import numpy as np

from backend.speech.constants import TARGET_NUM_SAMPLES, TARGET_SAMPLE_RATE


class AudioLoadError(ValueError):
    """Raised when an audio file or buffer is unreadable, corrupt, or unsupported."""


def resample_linear(waveform: np.ndarray, orig_sr: int, target_sr: int = TARGET_SAMPLE_RATE) -> np.ndarray:
    """Deterministic linear resampling to `target_sr` without external DSP libraries."""
    if orig_sr <= 0 or target_sr <= 0:
        raise AudioLoadError(f"Invalid sample rate conversion: {orig_sr} -> {target_sr}")
    if orig_sr == target_sr or waveform.size == 0:
        return waveform.astype(np.float32)

    target_len = max(1, int(round(waveform.shape[0] * (target_sr / float(orig_sr)))))
    x_old = np.linspace(0.0, 1.0, num=waveform.shape[0], endpoint=False)
    x_new = np.linspace(0.0, 1.0, num=target_len, endpoint=False)
    return np.interp(x_new, x_old, waveform).astype(np.float32)


def decode_wav_bytes(wav_bytes: bytes, target_sr: int = TARGET_SAMPLE_RATE) -> Tuple[np.ndarray, int]:
    """
    Decodes raw WAV bytes into float32 mono waveform normalized to [-1.0, 1.0]
    and resamples to `target_sr` (16 kHz) if required.
    """
    if not wav_bytes:
        raise AudioLoadError("Empty audio buffer.")

    try:
        with wave.open(io.BytesIO(wav_bytes), "rb") as wf:
            channels = wf.getnchannels()
            sample_width = wf.getsampwidth()
            orig_sr = wf.getframerate()
            n_frames = wf.getnframes()
            raw_frames = wf.readframes(n_frames)
    except (wave.Error, EOFError, OSError) as exc:
        raise AudioLoadError(f"Invalid or corrupted WAV audio: {exc}") from exc

    if orig_sr <= 0 or n_frames <= 0 or not raw_frames:
        raise AudioLoadError("WAV audio contains zero frames or invalid sample rate.")

    if sample_width == 1:
        samples = (np.frombuffer(raw_frames, dtype=np.uint8).astype(np.float32) - 128.0) / 128.0
    elif sample_width == 2:
        samples = np.frombuffer(raw_frames, dtype=np.int16).astype(np.float32) / 32768.0
    elif sample_width == 4:
        samples = np.frombuffer(raw_frames, dtype=np.int32).astype(np.float32) / 2147483648.0
    else:
        raise AudioLoadError(f"Unsupported WAV sample width: {sample_width} bytes.")

    if channels > 1:
        usable = (len(samples) // channels) * channels
        samples = samples[:usable].reshape(-1, channels).mean(axis=1)
    elif channels < 1:
        raise AudioLoadError(f"Invalid channel count: {channels}")

    if samples.size == 0 or not np.all(np.isfinite(samples)):
        raise AudioLoadError("Audio contains NaN/Inf or no valid samples.")

    if orig_sr != target_sr:
        samples = resample_linear(samples, orig_sr=orig_sr, target_sr=target_sr)

    return samples.astype(np.float32), target_sr


def load_wav_file(path: Path | str, target_sr: int = TARGET_SAMPLE_RATE) -> Tuple[np.ndarray, int]:
    """Loads a WAV file from disk and validates/resamples it to `target_sr`."""
    p = Path(path)
    if not p.exists() or not p.is_file():
        raise AudioLoadError(f"Audio file does not exist: '{p}'")
    return decode_wav_bytes(p.read_bytes(), target_sr=target_sr)


def preprocess_waveform(
    waveform: np.ndarray,
    target_samples: int = TARGET_NUM_SAMPLES,
    remove_dc: bool = True,
    peak_normalize: bool = True,
    random_crop: bool = False,
) -> np.ndarray:
    """
    Normalizes waveform duration to `target_samples` (16,000 = 1.0s at 16 kHz),
    removes DC offset, and optionally applies peak normalization while preserving
    near-silent clips without amplifying quantization noise.
    """
    if waveform.ndim != 1:
        waveform = waveform.reshape(-1)
    x = waveform.astype(np.float32, copy=True)

    if remove_dc and x.size > 0:
        x = x - float(np.mean(x))

    if x.size < target_samples:
        pad = target_samples - x.size
        x = np.pad(x, (0, pad), mode="constant", constant_values=0.0)
    elif x.size > target_samples:
        if random_crop:
            start = random.randint(0, x.size - target_samples)
        else:
            start = 0
        x = x[start : start + target_samples]

    if peak_normalize:
        peak = float(np.max(np.abs(x))) if x.size > 0 else 0.0
        if peak > 1e-3:
            x = x / peak

    return np.clip(x, -1.0, 1.0).astype(np.float32)
