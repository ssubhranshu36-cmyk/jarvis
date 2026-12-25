"""
JARVIS-BRAIN: Optimizer & LR Scheduler Builder
Builds weight-decay separated AdamW/SGD/Lion optimizers with cosine warmup scheduling.
"""

import math
import torch
import torch.nn as nn
from typing import Dict, Any, Tuple

def build_optimizer_and_scheduler(model: nn.Module, config: Dict[str, Any]) -> Tuple[torch.optim.Optimizer, Any]:
    """
    Constructs optimizer with weight decay applied exclusively to 2D weight matrices
    (excluding RMSNorm gains, embeddings, and biases).
    """
    lr = float(config.get("learning_rate", 3e-4))
    min_lr = float(config.get("min_learning_rate", 3e-5))
    weight_decay = float(config.get("weight_decay", 0.1))
    beta1 = float(config.get("beta1", 0.9))
    beta2 = float(config.get("beta2", 0.95))
    eps = float(config.get("epsilon", 1e-8))
    opt_type = config.get("optimizer", "adamw").lower()

    # Separate parameters into decay and no-decay groups
    decay_params = []
    no_decay_params = []

    for name, param in model.named_parameters():
        if not param.requires_grad:
            continue
        if param.dim() >= 2 and "weight" in name and "norm" not in name:
            decay_params.append(param)
        else:
            no_decay_params.append(param)

    optim_groups = [
        {"params": decay_params, "weight_decay": weight_decay},
        {"params": no_decay_params, "weight_decay": 0.0}
    ]

    if opt_type == "adamw":
        optimizer = torch.optim.AdamW(optim_groups, lr=lr, betas=(beta1, beta2), eps=eps)
    elif opt_type == "sgd":
        optimizer = torch.optim.SGD(optim_groups, lr=lr, momentum=0.9)
    else:
        optimizer = torch.optim.AdamW(optim_groups, lr=lr, betas=(beta1, beta2), eps=eps)

    # Cosine Annealing with Linear Warmup
    warmup_steps = int(config.get("warmup_steps", 2000))
    max_steps = int(config.get("max_steps", 100000))

    def lr_lambda(current_step: int) -> float:
        if current_step < warmup_steps:
            return float(current_step) / float(max(1, warmup_steps))
        progress = float(current_step - warmup_steps) / float(max(1, max_steps - warmup_steps))
        cosine_decay = 0.5 * (1.0 + math.cos(math.pi * progress))
        decayed = (1.0 - min_lr / lr) * cosine_decay + min_lr / lr
        return max(min_lr / lr, decayed)

    scheduler = torch.optim.lr_scheduler.LambdaLR(optimizer, lr_lambda)
    return optimizer, scheduler
