# JARVIS — Speech Commands Dataset Integration Guide

## 1. Integration Architecture

The Google Speech Commands (`v0.01` / `v0.02`) dataset loader and keyword-spotting (KWS) pipeline are integrated cleanly into `backend/speech/` and wired into `backend/modules/voice_service.py` and `backend/app.py` without modifying UI designs or duplicating the browser Web Speech STT engine.

```text
Client Audio / Transcript (Web, Desktop, Android)
  │
  ├── Browser WebSpeech STT (en-US, hi-IN, or-IN) ──► POST /api/voice/classify
  │                                                         │
  │                                            PhraseWakeWordDetector + IntentClassifier
  │
  └── 16 kHz WAV Audio ──► VoiceService.analyze_audio_command(wav_bytes, language)
                                │
                    ┌───────────┴───────────┐
           language == "en*"         non-English ("or-IN", "hi-IN", ...)
                    │                       │
                    ▼                       ▼
         VoiceActivityDetector      MultilingualSpeechRouter
          (RMS dBFS + ZCR)          -> BrowserDelegatedSTTProvider / future Indic ASR
                    │
                    ▼
             KeywordSpotter (16 kHz Log-Mel -> DepthwiseSeparableKWS)
          [yes, no, up, down, left, right, on, off, stop, go, _unknown_, _silence_]
                    │
                    ▼
             IntentClassifier ──► Structured Intent (ExecutionEngine / BrainAdapter boundary)
```

---

## 2. Dependencies

Core runtime dependencies already present in Python `3.14` (`torch >= 2.0`, `numpy >= 1.24`, `fastapi`, `pydantic`, `pyyaml`) plus Python standard library (`wave`, `tarfile`, `urllib.request`, `io`).

Optional dependencies (not required for local loading, preprocessing, or training):
- `datasets` (HuggingFace `datasets`): enables direct instantiation of `backend.speech.datasets.speech_commands.SpeechCommands` (`GeneratorBasedBuilder`).

---

## 3. Dataset Versions & Licensing

- **Code License (`speech_commands.py`):** Apache License 2.0 (preserved in `backend/speech/datasets/speech_commands.py`).
- **Dataset License:** Creative Commons Attribution 4.0 International (`CC BY 4.0`).
- **Version `v0.01`:** 30 English words (10 core commands + 20 auxiliary words) + `_silence_` (`31` raw labels).
- **Version `v0.02`:** 35 English words (10 core commands + 25 auxiliary words: adds `backward`, `forward`, `follow`, `learn`, `visual`) + `_silence_` (`36` raw labels).
- **Standard KWS Label Mode (`12` classes):** Collapses auxiliary words into `_unknown_` while keeping `WORDS` (`yes`, `no`, `up`, `down`, `left`, `right`, `on`, `off`, `stop`, `go`) and `_silence_`.

---

## 4. Manual Dataset Download Instructions

JARVIS **never** downloads Speech Commands automatically during startup. To download explicitly:

```powershell
# Inspect local dataset readiness (defaults to v0.02 under data/speech_commands/)
python -m backend.speech.cli info --version v0.02

# Download all splits (train, validation, test) for v0.02
python -m backend.speech.cli download --version v0.02 --splits train validation test

# Or download v0.01
python -m backend.speech.cli download --version v0.01 --splits train validation test
```

Alternatively, place pre-downloaded archives (`v0.02_train.tar.gz`, `v0.02_validation.tar.gz`, `v0.02_test.tar.gz`) or extracted split directories (`train/`, `validation/`, `test/`) inside `data/speech_commands/v0.02/`.

---

## 5. Manual KWS Model Training & Evaluation Instructions

JARVIS **never** trains models automatically on startup. To train and evaluate the lightweight `DepthwiseSeparableKWS` model manually after downloading the dataset:

```powershell
# Train for 10 epochs on v0.02 (evaluates validation & test splits + confusion matrix)
python -m backend.speech.cli train --version v0.02 --epochs 10 --batch-size 32 --save-name kws_latest
```

Checkpoints are saved safely to `data/speech_checkpoints/kws_latest.pt` (weights) and `data/speech_checkpoints/kws_latest.meta.json` (labels & evaluation metrics). On subsequent JARVIS backend startups, `VoiceService` automatically detects and loads `SPEECH_KWS_CHECKPOINT` if present (`weights_only=True`).

To swap in a different PyTorch model architecture, subclass `BaseKeywordSpottingModel` in `backend/speech/models/kws_cnn.py` and register it in `build_kws_model()`.

---

## 6. Testing Instructions

Run the isolated Speech Commands unit tests (uses synthetic temporary 16 kHz / multi-rate WAVs and `.tar.gz` archives; does not require downloading the dataset):

```powershell
python -m unittest backend/tests/test_speech_commands.py -v
```

---

## 7. Limitations & Future Multilingual Expansion

- **English-Only KWS Scope:** Google Speech Commands (`v0.01` / `v0.02`) contains **spoken English words only** (predominantly 1-second isolated commands). It does **not** recognize Odia, Hindi, continuous multi-word English sentences, or JARVIS-specific custom wake words (`"jarvis"`).
- **No Unverified Accuracy Claims:** When no trained checkpoint is loaded, `KeywordSpotter` distinguishes `_silence_` (via calibrated dBFS VAD) from non-silent speech (`_unknown_`, `model_loaded=False`) without fabricating command predictions or accuracy metrics.
- **Multilingual Separation:** Non-English locales (e.g., `or-IN` Odia, `hi-IN` Hindi) are explicitly bypassed from English KWS via `MultilingualSpeechRouter` and routed to `SpeechToTextProvider` (currently `BrowserDelegatedSTTProvider`, ready to swap in local Whisper, IndicConformer, or cloud/offline ASR adapters cleanly).
