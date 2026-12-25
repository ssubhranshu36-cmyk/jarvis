"""
JARVIS Lightweight Keyword-Spotting (KWS) Model Architectures.

Provides a replaceable PyTorch neural architecture (`DepthwiseSeparableKWS`)
operating on 2D Log-Mel spectrograms `(B, 1, n_mels, n_frames)`.
"""

from __future__ import annotations

from typing import List
import torch
import torch.nn as nn


class BaseKeywordSpottingModel(nn.Module):
    """Interface for replaceable JARVIS keyword-spotting models."""

    def __init__(self, num_classes: int, labels: List[str] | None = None):
        super().__init__()
        self.num_classes = num_classes
        self.labels = labels or []


class _DSConvBlock(nn.Module):
    """Depthwise-separable 2D convolution block with BatchNorm and ReLU6."""

    def __init__(self, in_ch: int, out_ch: int, stride: int = 1):
        super().__init__()
        self.depthwise = nn.Conv2d(
            in_ch, in_ch, kernel_size=3, stride=stride, padding=1, groups=in_ch, bias=False
        )
        self.bn1 = nn.BatchNorm2d(in_ch)
        self.pointwise = nn.Conv2d(in_ch, out_ch, kernel_size=1, bias=False)
        self.bn2 = nn.BatchNorm2d(out_ch)
        self.act = nn.ReLU6(inplace=True)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        x = self.act(self.bn1(self.depthwise(x)))
        x = self.act(self.bn2(self.pointwise(x)))
        return x


class DepthwiseSeparableKWS(BaseKeywordSpottingModel):
    """
    Lightweight DS-CNN keyword spotter inspired by edge KWS designs.
    Designed for fast CPU/GPU training and inference on 16 kHz 1-second audio.
    """

    def __init__(
        self,
        num_classes: int = 12,
        labels: List[str] | None = None,
        base_channels: int = 48,
        dropout: float = 0.2,
    ):
        super().__init__(num_classes=num_classes, labels=labels)
        self.stem = nn.Sequential(
            nn.Conv2d(1, base_channels, kernel_size=(5, 5), stride=(2, 2), padding=2, bias=False),
            nn.BatchNorm2d(base_channels),
            nn.ReLU6(inplace=True),
        )
        self.blocks = nn.Sequential(
            _DSConvBlock(base_channels, base_channels, stride=1),
            _DSConvBlock(base_channels, base_channels * 2, stride=2),
            _DSConvBlock(base_channels * 2, base_channels * 2, stride=1),
            _DSConvBlock(base_channels * 2, base_channels * 2, stride=1),
        )
        self.pool = nn.AdaptiveAvgPool2d((1, 1))
        self.dropout = nn.Dropout(p=dropout)
        self.classifier = nn.Linear(base_channels * 2, num_classes)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        # x: (B, 1, n_mels, n_frames)
        h = self.stem(x)
        h = self.blocks(h)
        h = self.pool(h).flatten(1)
        h = self.dropout(h)
        return self.classifier(h)


def build_kws_model(
    arch: str = "ds_cnn",
    num_classes: int = 12,
    labels: List[str] | None = None,
    **kwargs,
) -> BaseKeywordSpottingModel:
    """Factory function enabling drop-in replacement of KWS model architectures."""
    arch_norm = arch.strip().lower()
    if arch_norm in ("ds_cnn", "dscnn", "default"):
        return DepthwiseSeparableKWS(num_classes=num_classes, labels=labels, **kwargs)
    raise ValueError(f"Unsupported KWS architecture '{arch}'. Supported: ['ds_cnn'].")
