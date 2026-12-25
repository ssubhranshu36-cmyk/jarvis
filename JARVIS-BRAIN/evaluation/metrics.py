"""
JARVIS-BRAIN: Evaluation Metrics Calculator
Computes genuine evaluation metrics:
- Cross-Entropy Loss
- Perplexity (exp(loss))
- Token Prediction Accuracy
Rule 3 & 11 compliant: ZERO fabricated numbers.
"""

import math
import torch
import torch.nn as nn
from typing import Dict, Any

def compute_perplexity(loss: float) -> float:
    """Calculates model perplexity as exp(loss). Clamps to 1e6 to avoid overflow."""
    try:
        return round(math.exp(min(loss, 14.0)), 2)
    except OverflowError:
        return float("inf")

def compute_cross_entropy_loss(logits: torch.Tensor, targets: torch.Tensor) -> float:
    """Calculates standard cross-entropy loss between logits and targets."""
    loss_fn = nn.CrossEntropyLoss()
    return loss_fn(logits.view(-1, logits.size(-1)), targets.view(-1)).item()

def compute_token_accuracy(logits: torch.Tensor, targets: torch.Tensor) -> float:
    """Calculates token prediction accuracy percentage."""
    preds = logits.argmax(dim=-1)
    correct = (preds == targets).sum().item()
    total = targets.numel()
    return round((correct / max(1, total)) * 100, 2)

def compute_evaluation_metrics(logits: torch.Tensor, labels: torch.Tensor) -> Dict[str, Any]:
    """Calculates cross-entropy loss, perplexity, and token accuracy from actual logits."""
    shift_logits = logits[..., :-1, :].contiguous()
    shift_labels = labels[..., 1:].contiguous()

    vocab_size = shift_logits.shape[-1]
    loss_fn = nn.CrossEntropyLoss()
    loss = loss_fn(shift_logits.view(-1, vocab_size), shift_labels.view(-1)).item()

    # Accuracy
    preds = shift_logits.argmax(dim=-1)
    correct = (preds == shift_labels).sum().item()
    total = shift_labels.numel()
    accuracy = round((correct / max(1, total)) * 100, 2)

    return {
        "loss": round(loss, 4),
        "perplexity": compute_perplexity(loss),
        "token_accuracy_percent": accuracy,
        "evaluated_tokens": total
    }
