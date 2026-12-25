"""
JARVIS-BRAIN: Model Loader & Factory
Instantiates models from configuration and manages state serialization.
"""

from pathlib import Path
from typing import Dict, Any, Optional
import yaml
import torch
from .architecture import JarvisTransformer
from .initialization import initialize_model_weights, verify_random_weights

def create_model_from_config(config_path_or_dict) -> JarvisTransformer:
    """Instantiates a JarvisTransformer with pure random weights from config."""
    if isinstance(config_path_or_dict, (str, Path)):
        with open(config_path_or_dict, "r", encoding="utf-8") as f:
            cfg = yaml.safe_load(f)
    else:
        cfg = config_path_or_dict

    model = JarvisTransformer(cfg)
    initialize_model_weights(model)
    return model

def save_checkpoint_weights(model: JarvisTransformer, path: Path, optimizer=None, step: int = 0, metadata: Optional[Dict[str, Any]] = None):
    """Saves atomic PyTorch model state_dict along with optional metadata."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "model_state_dict": model.state_dict(),
        "config": model.config,
        "step": step,
        "metadata": metadata or {}
    }
    if optimizer is not None:
        payload["optimizer_state_dict"] = optimizer.state_dict()
    torch.save(payload, path)

def load_checkpoint_weights(path: Path, model: Optional[JarvisTransformer] = None) -> JarvisTransformer:
    """Loads weights into an existing or newly created JarvisTransformer instance."""
    path = Path(path)
    if not path.exists():
        raise FileNotFoundError(f"Checkpoint file not found at: {path}")

    checkpoint = torch.load(path, map_location="cpu")
    config = checkpoint.get("config", {})
    if model is None:
        model = JarvisTransformer(config)
    model.load_state_dict(checkpoint["model_state_dict"])
    return model
