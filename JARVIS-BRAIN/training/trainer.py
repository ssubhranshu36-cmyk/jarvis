"""
JARVIS-BRAIN: PyTorch Training Engine
Executes training steps over batches without auto-starting or fabricating data.
"""

import time
import torch
import torch.nn as nn
from typing import Dict, Any, Optional, Iterator
from .training_controller import training_controller
from .checkpoint_manager import checkpoint_manager

class JarvisTrainer:
    def __init__(
        self,
        model: nn.Module,
        optimizer: torch.optim.Optimizer,
        scheduler: Any,
        config: Dict[str, Any]
    ):
        self.model = model
        self.optimizer = optimizer
        self.scheduler = scheduler
        self.config = config

        self.grad_accum_steps = int(config.get("gradient_accumulation_steps", 8))
        self.max_grad_norm = float(config.get("max_grad_norm", 1.0))
        self.checkpoint_interval = int(config.get("checkpoint_steps", 1000))
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.model.to(self.device)

    def train_step(self, batch_inputs: torch.Tensor, batch_labels: torch.Tensor, step: int) -> float:
        """Executes a single forward and backward optimization step."""
        batch_inputs = batch_inputs.to(self.device)
        batch_labels = batch_labels.to(self.device)

        self.model.train()
        outputs = self.model(batch_inputs, labels=batch_labels)
        loss = outputs["loss"] / self.grad_accum_steps
        loss.backward()

        if (step + 1) % self.grad_accum_steps == 0:
            torch.nn.utils.clip_grad_norm_(self.model.parameters(), self.max_grad_norm)
            self.optimizer.step()
            self.scheduler.step()
            self.optimizer.zero_grad()

        actual_loss = outputs["loss"].item()
        lr = self.scheduler.get_last_lr()[0]
        training_controller.record_step_metric(step=step, loss=actual_loss, lr=lr)

        # Trigger periodic checkpoint
        if (step + 1) % self.checkpoint_interval == 0:
            checkpoint_manager.create_checkpoint(
                model=self.model,
                optimizer=self.optimizer,
                step=step,
                loss=actual_loss,
                note=f"Automatic periodic snapshot at step {step}"
            )

        return actual_loss
