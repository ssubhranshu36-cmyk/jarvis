# JARVIS Speech Intelligence & Speech Commands Module

Modular speech recognition, keyword spotting (KWS), and voice-command routing package integrated into `backend/`.

## Modules
- `datasets/speech_commands.py`: Preserved Apache-2.0 HuggingFace builder definitions, CC BY 4.0 dataset metadata, `v0.01`/`v0.02` labels (`WORDS`, `UNKNOWN_WORDS_V1`, `UNKNOWN_WORDS_V2`, `SILENCE`), with graceful optional `datasets` import.
- `datasets/loader.py`: `SpeechCommandsDatasetManager` for manual download, local directory & `.tar.gz` split indexing, JSON metadata caching, 16 kHz audio resampling/normalization, and PyTorch `Dataset` creation.
- `features.py`: Pure NumPy/PyTorch `LogMelExtractor` (40 mel bins @ 16 kHz) and `compute_rms_db`.
- `models/kws_cnn.py`: Replaceable `DepthwiseSeparableKWS` neural architecture (`build_kws_model`).
- `training/kws_trainer.py`: Manual `KWSTrainer` with accuracy, per-class metrics, confusion matrix, and safe `weights_only=True` checkpoints.
- `intelligence.py`: Modular `VoiceActivityDetector` -> `WakeWordDetector` -> `KeywordSpotter` (English only) + separated `MultilingualSpeechRouter` -> `IntentClassifier`.
- `cli.py`: Manual CLI for dataset inspection, downloading, and KWS model training (`python -m backend.speech.cli ...`).
