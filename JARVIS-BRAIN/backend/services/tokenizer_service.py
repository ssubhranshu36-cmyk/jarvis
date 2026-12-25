"""
JARVIS-BRAIN: Tokenizer Service
Manages tokenizer configuration, manual training, encode/decode testing.
"""

import sys
from pathlib import Path
brain_root = str(Path(__file__).resolve().parent.parent.parent)
if brain_root not in sys.path:
    sys.path.insert(0, brain_root)

from typing import Dict, Any, List, Optional
import yaml
from tokenizer.tokenizer_trainer import BPETokenizerTrainer
from tokenizer.tokenizer_loader import JarvisTokenizer
from .dataset_service import dataset_service

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
CONFIG_PATH = ROOT_DIR / "configs" / "tokenizer_config.yaml"
TOKENIZER_DIR = ROOT_DIR / "tokenizer"

class TokenizerService:
    def __init__(self):
        self.tokenizer = JarvisTokenizer(TOKENIZER_DIR)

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

    def get_status(self) -> Dict[str, Any]:
        cfg = self.get_config()
        vocab_file = TOKENIZER_DIR / "vocab.json"
        is_trained = vocab_file.exists()
        vocab_size = self.tokenizer.get_vocab_size()

        return {
            "status": "TRAINED" if is_trained else "UNINITIALIZED",
            "tokenizer_type": cfg.get("tokenizer_type", "BPE"),
            "target_vocab_size": cfg.get("target_vocab_size", 32000),
            "current_vocab_size": vocab_size,
            "special_tokens": cfg.get("special_tokens", {}),
            "vocab_file_exists": is_trained
        }

    def train_tokenizer(self, category: str, filename: str) -> Dict[str, Any]:
        """Manually trains BPE tokenizer on a specific dataset file."""
        dataset_path = dataset_service.root_dir / category / filename
        if not dataset_path.exists():
            return {"success": False, "error": f"File '{filename}' not found in category '{category}'."}

        cfg = self.get_config()
        target_vocab = int(cfg.get("target_vocab_size", 32000))
        special_toks = list(cfg.get("special_tokens", {}).values())

        trainer = BPETokenizerTrainer(target_vocab_size=target_vocab, special_tokens=special_toks)
        result = trainer.train_on_files([dataset_path])
        trainer.save(TOKENIZER_DIR)

        # Reload runtime tokenizer
        self.tokenizer = JarvisTokenizer(TOKENIZER_DIR)
        result["success"] = True
        result["current_vocab_size"] = self.tokenizer.get_vocab_size()
        return result

    def test_encode_decode(self, text: str) -> Dict[str, Any]:
        token_ids = self.tokenizer.encode(text)
        decoded = self.tokenizer.decode(token_ids)
        tokens = [self.tokenizer.id_to_token.get(i, f"<{i}>") for i in token_ids]

        return {
            "input_text": text,
            "token_ids": token_ids,
            "tokens": tokens,
            "token_count": len(token_ids),
            "decoded_text": decoded
        }

tokenizer_service = TokenizerService()
