"""
JARVIS-BRAIN: Model Architecture Service
Provides model configuration, mathematical parameter estimation, and random weight initialization.
"""

import sys
from pathlib import Path
brain_root = str(Path(__file__).resolve().parent.parent.parent)
if brain_root not in sys.path:
    sys.path.insert(0, brain_root)

from typing import Dict, Any, Optional
import yaml
from model.architecture import calculate_model_parameters, JarvisTransformer
from model.initialization import initialize_model_weights, verify_random_weights

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
CONFIG_PATH = ROOT_DIR / "configs" / "model_config.yaml"

class ModelService:
    def get_config(self) -> Dict[str, Any]:
        if CONFIG_PATH.exists():
            with open(CONFIG_PATH, "r", encoding="utf-8") as f:
                return yaml.safe_load(f) or {}
        return {}

    def update_config(self, new_config: Dict[str, Any]) -> Dict[str, Any]:
        current = self.get_config()
        current.update(new_config)
        with open(CONFIG_PATH, "w", encoding="utf-8") as f:
            yaml.dump(current, f, indent=2)
        return current

    def get_parameter_summary(self) -> Dict[str, Any]:
        cfg = self.get_config()
        return calculate_model_parameters(cfg)

    def instantiate_and_verify_random(self) -> Dict[str, Any]:
        """Creates a fresh model instance and verifies 100% random weights (no pretrained)."""
        cfg = self.get_config()
        model = JarvisTransformer(cfg)
        init_res = initialize_model_weights(model)
        verify_res = verify_random_weights(model)

        return {
            "initialization": init_res,
            "verification": verify_res,
            "model_name": cfg.get("model_name", "JARVIS-Core"),
            "num_layers": cfg.get("num_layers", 32)
        }

model_service = ModelService()
