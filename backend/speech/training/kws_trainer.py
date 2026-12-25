"""
JARVIS Lightweight Keyword-Spotting (KWS) Training & Evaluation Pipeline.

Requirements enforced:
- Uses 16 kHz Log-Mel spectrogram feature extraction (`LogMelExtractor`).
- Supports training, validation, and testing splits.
- Computes real accuracy and per-command confusion matrix (zero fabricated results).
- Saves checkpoints safely (`state_dict` + JSON metadata, loaded with `weights_only=True`).
- Replaceable model architecture via `build_kws_model`.
- Strictly optional and manual: NEVER trains automatically on JARVIS startup.
"""

from __future__ import annotations

import json
import time
from dataclasses import dataclass, asdict
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import DataLoader

from backend.core.logger import logger
from backend.speech.datasets.loader import SpeechCommandsDatasetManager
from backend.speech.features import LogMelExtractor
from backend.speech.models.kws_cnn import BaseKeywordSpottingModel, build_kws_model


@dataclass
class KWSTrainingConfig:
    version: str = "v0.02"
    label_mode: str = "standard"
    arch: str = "ds_cnn"
    epochs: int = 10
    batch_size: int = 32
    learning_rate: float = 1e-3
    weight_decay: float = 1e-4
    base_channels: int = 48
    dropout: float = 0.2
    augment_noise: bool = True
    device: str = "auto"


def compute_confusion_matrix(
    y_true: List[int],
    y_pred: List[int],
    num_classes: int,
) -> List[List[int]]:
    """Computes `num_classes x num_classes` integer confusion matrix (`rows=true, cols=pred`)."""
    cm = np.zeros((num_classes, num_classes), dtype=np.int64)
    for t, p in zip(y_true, y_pred):
        if 0 <= t < num_classes and 0 <= p < num_classes:
            cm[t, p] += 1
    return cm.tolist()


class KWSTrainer:
    """Trains and evaluates a replaceable KWS model on `SpeechCommandsDatasetManager`."""

    DEFAULT_CHECKPOINT_DIR = (
        Path(__file__).resolve().parent.parent.parent.parent / "data" / "speech_checkpoints"
    )

    def __init__(
        self,
        config: Optional[KWSTrainingConfig] = None,
        checkpoint_dir: Optional[Path | str] = None,
        model: Optional[BaseKeywordSpottingModel] = None,
    ):
        self.config = config or KWSTrainingConfig()
        self.checkpoint_dir = Path(checkpoint_dir) if checkpoint_dir else self.DEFAULT_CHECKPOINT_DIR
        self.extractor = LogMelExtractor()

        if self.config.device == "auto":
            self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        else:
            self.device = torch.device(self.config.device)

        self.model = model
        self.labels: List[str] = []

    def _ensure_model(self, labels: List[str]) -> BaseKeywordSpottingModel:
        self.labels = list(labels)
        if self.model is None:
            self.model = build_kws_model(
                arch=self.config.arch,
                num_classes=len(self.labels),
                labels=self.labels,
                base_channels=self.config.base_channels,
                dropout=self.config.dropout,
            )
        self.model.to(self.device)
        return self.model

    def evaluate_loader(
        self,
        loader: DataLoader,
        labels: List[str],
    ) -> Dict[str, Any]:
        """Evaluates genuine cross-entropy loss, accuracy, and confusion matrix on a DataLoader."""
        model = self._ensure_model(labels)
        model.eval()
        criterion = nn.CrossEntropyLoss()

        total_loss = 0.0
        total_samples = 0
        y_true: List[int] = []
        y_pred: List[int] = []

        with torch.no_grad():
            for inputs, targets in loader:
                inputs = inputs.to(self.device)
                targets = targets.to(self.device, dtype=torch.long)
                logits = model(inputs)
                loss = criterion(logits, targets)

                bs = targets.size(0)
                total_loss += loss.item() * bs
                total_samples += bs
                preds = logits.argmax(dim=-1)
                y_true.extend(targets.cpu().tolist())
                y_pred.extend(preds.cpu().tolist())

        if total_samples == 0:
            raise ValueError("Evaluation split produced zero samples.")

        correct = sum(1 for t, p in zip(y_true, y_pred) if t == p)
        accuracy = correct / float(total_samples)
        cm = compute_confusion_matrix(y_true, y_pred, num_classes=len(labels))

        per_class_accuracy: Dict[str, Optional[float]] = {}
        for idx, lbl in enumerate(labels):
            row_sum = sum(cm[idx])
            per_class_accuracy[lbl] = round(cm[idx][idx] / float(row_sum), 4) if row_sum > 0 else None

        return {
            "samples": total_samples,
            "loss": round(total_loss / float(total_samples), 4),
            "accuracy": round(accuracy, 4),
            "labels": labels,
            "confusion_matrix": cm,
            "per_class_accuracy": per_class_accuracy,
        }

    def train(
        self,
        dataset_manager: SpeechCommandsDatasetManager,
        max_train_samples: Optional[int] = None,
        max_val_samples: Optional[int] = None,
        max_test_samples: Optional[int] = None,
        save_name: str = "kws_latest",
    ) -> Dict[str, Any]:
        """
        Manually executes KWS training on `train`, validation on `validation`,
        and optional final evaluation on `test` if available.
        """
        train_ds = dataset_manager.build_torch_dataset(
            split="train",
            feature_extractor=self.extractor,
            max_samples=max_train_samples,
            augment_noise=self.config.augment_noise,
        )
        val_ds = dataset_manager.build_torch_dataset(
            split="validation",
            feature_extractor=self.extractor,
            max_samples=max_val_samples,
            augment_noise=False,
        )

        train_loader = DataLoader(train_ds, batch_size=self.config.batch_size, shuffle=True)
        val_loader = DataLoader(val_ds, batch_size=self.config.batch_size, shuffle=False)

        model = self._ensure_model(dataset_manager.labels)
        optimizer = torch.optim.AdamW(
            model.parameters(),
            lr=self.config.learning_rate,
            weight_decay=self.config.weight_decay,
        )
        criterion = nn.CrossEntropyLoss()

        history: List[Dict[str, Any]] = []
        best_val_acc = -1.0
        best_checkpoint: Optional[Path] = None
        t0 = time.time()

        logger.info(
            f"Starting manual KWS training: version={dataset_manager.version}, "
            f"classes={len(dataset_manager.labels)}, train={len(train_ds)}, val={len(val_ds)}, device={self.device}"
        )

        for epoch in range(1, self.config.epochs + 1):
            model.train()
            epoch_loss = 0.0
            epoch_correct = 0
            epoch_total = 0

            for inputs, targets in train_loader:
                inputs = inputs.to(self.device)
                targets = targets.to(self.device, dtype=torch.long)
                optimizer.zero_grad()
                logits = model(inputs)
                loss = criterion(logits, targets)
                loss.backward()
                optimizer.step()

                bs = targets.size(0)
                epoch_loss += loss.item() * bs
                epoch_correct += (logits.argmax(dim=-1) == targets).sum().item()
                epoch_total += bs

            train_loss = epoch_loss / max(1, epoch_total)
            train_acc = epoch_correct / max(1, epoch_total)
            val_metrics = self.evaluate_loader(val_loader, dataset_manager.labels)

            epoch_summary = {
                "epoch": epoch,
                "train_loss": round(train_loss, 4),
                "train_accuracy": round(train_acc, 4),
                "val_loss": val_metrics["loss"],
                "val_accuracy": val_metrics["accuracy"],
            }
            history.append(epoch_summary)

            if val_metrics["accuracy"] >= best_val_acc:
                best_val_acc = val_metrics["accuracy"]
                best_checkpoint = self.save_checkpoint(
                    name=save_name,
                    metrics=val_metrics,
                    epoch=epoch,
                )

        # Optional test split evaluation if present
        test_metrics: Optional[Dict[str, Any]] = None
        try:
            test_ds = dataset_manager.build_torch_dataset(
                split="test",
                feature_extractor=self.extractor,
                max_samples=max_test_samples,
                augment_noise=False,
            )
            test_loader = DataLoader(test_ds, batch_size=self.config.batch_size, shuffle=False)
            test_metrics = self.evaluate_loader(test_loader, dataset_manager.labels)
        except FileNotFoundError:
            test_metrics = None

        return {
            "status": "COMPLETED",
            "elapsed_seconds": round(time.time() - t0, 2),
            "epochs": self.config.epochs,
            "history": history,
            "best_val_accuracy": best_val_acc,
            "test_metrics": test_metrics,
            "checkpoint_path": str(best_checkpoint) if best_checkpoint else None,
        }

    def save_checkpoint(
        self,
        name: str = "kws_latest",
        metrics: Optional[Dict[str, Any]] = None,
        epoch: int = 0,
    ) -> Path:
        """Saves model state_dict (`.pt`) and metadata (`.json`) cleanly."""
        if self.model is None:
            raise RuntimeError("Cannot save checkpoint before model initialization.")

        self.checkpoint_dir.mkdir(parents=True, exist_ok=True)
        weights_path = self.checkpoint_dir / f"{name}.pt"
        meta_path = self.checkpoint_dir / f"{name}.meta.json"

        torch.save(self.model.state_dict(), weights_path)
        meta = {
            "arch": self.config.arch,
            "version": self.config.version,
            "label_mode": self.config.label_mode,
            "labels": self.labels,
            "base_channels": self.config.base_channels,
            "epoch": epoch,
            "metrics": metrics or {},
        }
        meta_path.write_text(json.dumps(meta, indent=2), encoding="utf-8")
        return weights_path

    @classmethod
    def load_checkpoint(
        cls,
        weights_path: Path | str,
        device: str = "cpu",
    ) -> Tuple[BaseKeywordSpottingModel, Dict[str, Any]]:
        """Loads a saved KWS checkpoint safely using `weights_only=True`."""
        w_path = Path(weights_path)
        if not w_path.exists():
            raise FileNotFoundError(f"KWS checkpoint not found: '{w_path}'")

        meta_path = w_path.with_suffix(".meta.json")
        if not meta_path.exists():
            raise FileNotFoundError(f"KWS checkpoint metadata missing: '{meta_path}'")

        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        labels = meta["labels"]
        model = build_kws_model(
            arch=meta.get("arch", "ds_cnn"),
            num_classes=len(labels),
            labels=labels,
            base_channels=int(meta.get("base_channels", 48)),
        )
        state_dict = torch.load(w_path, map_location=device, weights_only=True)
        model.load_state_dict(state_dict)
        model.eval()
        return model, meta
