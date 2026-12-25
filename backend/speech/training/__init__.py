"""Optional KWS model training and evaluation utilities."""

from backend.speech.training.kws_trainer import (
    KWSTrainer,
    KWSTrainingConfig,
    compute_confusion_matrix,
)

__all__ = [
    "KWSTrainer",
    "KWSTrainingConfig",
    "compute_confusion_matrix",
]
