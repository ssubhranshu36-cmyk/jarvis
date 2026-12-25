# Datasets Directory

This directory houses all training, pretraining, instruction, and evaluation corpora.

## Strict Rules
- **No Automatic Downloads**: The system will never pull external datasets without your explicit manual file upload or placement.
- **No Dummy / Synthetic Filler Data**: Empty folders remain empty until you populate them with real data.
- **Format Requirements**: Supported extensions are `.json`, `.jsonl`, `.txt`, and `.csv`.

## Subdirectory Structure
- `raw/`: Unprocessed text files, raw scraping dumps, and source exports.
- `processed/`: Cleaned, filtered, or pre-tokenized tensors ready for ingestion.
- `pretraining/`: Large text corpora intended for unsupervised next-token prediction.
- `instruction/`: Supervised fine-tuning pairs (`instruction`, `input`, `output`).
- `conversations/`: Multi-turn conversational dialogs (e.g., user/assistant transcripts).
- `programming/`: Source code, docstrings, and algorithmic reasoning datasets.
- `evaluation/`: Independent test sets for perplexity and validation loss computation.
