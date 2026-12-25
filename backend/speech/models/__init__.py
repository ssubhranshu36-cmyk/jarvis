"""Replaceable keyword-spotting model architectures for JARVIS."""

from backend.speech.models.kws_cnn import (
    BaseKeywordSpottingModel,
    DepthwiseSeparableKWS,
    build_kws_model,
)

__all__ = [
    "BaseKeywordSpottingModel",
    "DepthwiseSeparableKWS",
    "build_kws_model",
]
