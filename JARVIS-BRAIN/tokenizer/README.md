# Tokenizer Module

Contains the custom Byte-Pair Encoding (BPE) engine built to train directly on your local corpus without external dependencies.

## Key Components
- `tokenizer_trainer.py`: Reads raw text files from `datasets/`, generates frequency dictionaries, and computes iterative merge pairs up to your defined vocabulary limit.
- `tokenizer_loader.py`: Loads trained vocabulary and merge tables, encodes arbitrary strings into numerical token ID arrays, and decodes token ID arrays back into text.
- Special tokens are safely preserved and guaranteed to maintain stable IDs across encoding and decoding sessions.
