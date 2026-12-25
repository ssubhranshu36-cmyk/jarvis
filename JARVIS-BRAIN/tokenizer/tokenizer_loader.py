"""
JARVIS-BRAIN: Tokenizer Loader & Runtime Encoder/Decoder
Loads vocab.json and merges.txt, supports subword tokenization, encoding, and decoding.
"""

import json
from pathlib import Path
from typing import Dict, List, Tuple, Optional, Any

class JarvisTokenizer:
    def __init__(self, tokenizer_dir: Optional[Path] = None):
        self.vocab: Dict[str, int] = {}
        self.id_to_token: Dict[int, str] = {}
        self.bpe_ranks: Dict[Tuple[str, str], int] = {}
        self.special_tokens: List[str] = [
            "<pad>", "<unk>", "<s>", "</s>", "<mask >",
            "<jarvis_system>", "<user>", "<assistant>", "<thought>"
        ]
        self.pad_token_id = 0
        self.unk_token_id = 1
        self.bos_token_id = 2
        self.eos_token_id = 3

        if tokenizer_dir and Path(tokenizer_dir).exists():
            self.load(tokenizer_dir)
        else:
            self._init_default_base()

    def _init_default_base(self):
        """Initializes baseline ASCII + special tokens for scratch development."""
        self.vocab = {st: i for i, st in enumerate(self.special_tokens)}
        # Add byte-level fallback printable ASCII
        idx = len(self.vocab)
        for i in range(256):
            ch = chr(i) if 32 <= i <= 126 else f"<byte_{i}>"
            if ch not in self.vocab:
                self.vocab[ch] = idx
                idx += 1
        self.vocab["</w>"] = idx
        self.id_to_token = {v: k for k, v in self.vocab.items()}
        self.bpe_ranks = {}

    def load(self, tokenizer_dir: Path):
        tokenizer_dir = Path(tokenizer_dir)
        vocab_path = tokenizer_dir / "vocab.json"
        merges_path = tokenizer_dir / "merges.txt"

        if vocab_path.exists():
            with open(vocab_path, "r", encoding="utf-8") as f:
                self.vocab = json.load(f)
            self.id_to_token = {int(v): k for k, v in self.vocab.items()}

        if merges_path.exists():
            self.bpe_ranks = {}
            with open(merges_path, "r", encoding="utf-8") as f:
                for idx, line in enumerate(f):
                    parts = line.strip().split()
                    if len(parts) == 2:
                        self.bpe_ranks[(parts[0], parts[1])] = idx

    def _bpe(self, token: str) -> List[str]:
        word = tuple(list(token) + ["</w>"])
        pairs = set()
        for i in range(len(word) - 1):
            pairs.add((word[i], word[i + 1]))

        if not pairs:
            return list(word)

        while True:
            # Find the lowest rank bigram
            min_rank = float("inf")
            best_pair = None
            for p in pairs:
                rank = self.bpe_ranks.get(p, float("inf"))
                if rank < min_rank:
                    min_rank = rank
                    best_pair = p

            if best_pair is None or min_rank == float("inf"):
                break

            first, second = best_pair
            new_word = []
            i = 0
            while i < len(word):
                if i < len(word) - 1 and word[i] == first and word[i + 1] == second:
                    new_word.append(first + second)
                    i += 2
                else:
                    new_word.append(word[i])
                    i += 1
            word = tuple(new_word)
            if len(word) == 1:
                break
            pairs = set((word[j], word[j + 1]) for j in range(len(word) - 1))

        return list(word)

    def encode(self, text: str, add_special_tokens: bool = True) -> List[int]:
        """Encodes text to a list of integer token IDs."""
        tokens: List[str] = []
        for word in text.strip().split():
            tokens.extend(self._bpe(word))

        ids: List[int] = []
        if add_special_tokens:
            ids.append(self.bos_token_id)

        for t in tokens:
            if t in self.vocab:
                ids.append(self.vocab[t])
            else:
                # Byte fallback or unk
                for ch in t:
                    ids.append(self.vocab.get(ch, self.unk_token_id))

        if add_special_tokens:
            ids.append(self.eos_token_id)

        return ids

    def decode(self, token_ids: List[int], skip_special_tokens: bool = True) -> str:
        """Decodes token IDs back to human-readable string."""
        tokens = []
        for tid in token_ids:
            tok = self.id_to_token.get(tid, "<unk>")
            if skip_special_tokens and tok in self.special_tokens:
                continue
            tokens.append(tok)

        text = "".join(tokens).replace("</w>", " ").strip()
        return text

    def get_vocab_size(self) -> int:
        return len(self.vocab)
