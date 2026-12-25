"""
JARVIS Audio Feature Extraction Utilities.

Pure NumPy / PyTorch STFT and Log-Mel Spectrogram extraction at 16 kHz.
Requires zero external audio DSP libraries (`librosa` / `torchaudio` not needed).
"""

from __future__ import annotations

from typing import Optional
import numpy as np
import torch


def _hz_to_mel(hz: np.ndarray | float) -> np.ndarray | float:
    return 2595.0 * np.log10(1.0 + np.asarray(hz, dtype=np.float64) / 700.0)


def _mel_to_hz(mel: np.ndarray | float) -> np.ndarray | float:
    return 700.0 * (10.0 ** (np.asarray(mel, dtype=np.float64) / 2595.0) - 1.0)


def build_mel_filterbank(
    sample_rate: int = 16000,
    n_fft: int = 400,
    n_mels: int = 40,
    f_min: float = 20.0,
    f_max: Optional[float] = None,
) -> torch.Tensor:
    """Constructs a triangular Mel filterbank matrix of shape `(n_mels, n_fft // 2 + 1)`."""
    f_max = f_max if f_max is not None else sample_rate / 2.0
    n_freqs = n_fft // 2 + 1

    mel_points = np.linspace(_hz_to_mel(f_min), _hz_to_mel(f_max), num=n_mels + 2)
    hz_points = _mel_to_hz(mel_points)
    fft_freqs = np.linspace(0.0, sample_rate / 2.0, num=n_freqs)

    fb = np.zeros((n_mels, n_freqs), dtype=np.float32)
    for m in range(1, n_mels + 1):
        f_left, f_center, f_right = hz_points[m - 1], hz_points[m], hz_points[m + 1]
        if f_center > f_left:
            up = (fft_freqs - f_left) / (f_center - f_left)
        else:
            up = np.zeros_like(fft_freqs)
        if f_right > f_center:
            down = (f_right - fft_freqs) / (f_right - f_center)
        else:
            down = np.zeros_like(fft_freqs)
        fb[m - 1] = np.maximum(0.0, np.minimum(up, down))

    return torch.from_numpy(fb)


def compute_rms_db(waveform: np.ndarray, eps: float = 1e-9) -> float:
    """Computes root-mean-square signal level in decibels (dBFS)."""
    if waveform.size == 0:
        return -100.0
    rms = float(np.sqrt(np.mean(np.square(waveform, dtype=np.float64)) + eps))
    return float(20.0 * np.log10(max(rms, eps)))


class LogMelExtractor:
    """
    Extracts normalized 2D Log-Mel spectrograms `(1, n_mels, n_frames)` from
    16 kHz mono waveforms using PyTorch STFT.
    """

    def __init__(
        self,
        sample_rate: int = 16000,
        n_fft: int = 400,
        hop_length: int = 160,
        n_mels: int = 40,
        f_min: float = 20.0,
        f_max: Optional[float] = 7600.0,
        normalize: bool = True,
    ):
        self.sample_rate = sample_rate
        self.n_fft = n_fft
        self.hop_length = hop_length
        self.n_mels = n_mels
        self.normalize = normalize
        self.window = torch.hann_window(n_fft)
        self.mel_fb = build_mel_filterbank(
            sample_rate=sample_rate,
            n_fft=n_fft,
            n_mels=n_mels,
            f_min=f_min,
            f_max=f_max,
        )

    def __call__(self, waveform: np.ndarray | torch.Tensor) -> torch.Tensor:
        if isinstance(waveform, np.ndarray):
            x = torch.from_numpy(waveform.astype(np.float32))
        else:
            x = waveform.float()

        if x.ndim == 2:
            x = x.squeeze(0)
        if x.numel() < self.n_fft:
            x = torch.nn.functional.pad(x, (0, self.n_fft - x.numel()))

        stft = torch.stft(
            x,
            n_fft=self.n_fft,
            hop_length=self.hop_length,
            win_length=self.n_fft,
            window=self.window.to(x.device),
            center=True,
            return_complex=True,
        )
        power_spec = stft.abs().pow(2.0)  # (n_freqs, n_frames)
        mel_spec = torch.matmul(self.mel_fb.to(x.device), power_spec)
        log_mel = torch.log(mel_spec.clamp(min=1e-6))

        if self.normalize:
            mean = log_mel.mean()
            std = log_mel.std().clamp(min=1e-5)
            log_mel = (log_mel - mean) / std

        return log_mel.unsqueeze(0)  # (1, n_mels, n_frames)
