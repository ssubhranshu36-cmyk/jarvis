"""
Comprehensive Unit Tests for JARVIS Speech Commands Dataset & Voice Intelligence Integration.

Uses isolated temporary synthetic 16 kHz / multi-rate WAV files and tar archives so
tests execute completely offline without downloading the full Speech Commands corpus.
"""

from __future__ import annotations

import io
import math
import struct
import sys
import tarfile
import tempfile
import unittest
import wave
from pathlib import Path

import numpy as np
import torch

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.modules.voice_service import voice_service
from backend.speech.datasets.loader import (
    AudioLoadError,
    DatasetNotFoundError,
    SpeechCommandsDatasetManager,
    TARGET_NUM_SAMPLES,
    TARGET_SAMPLE_RATE,
    UNKNOWN_LABEL,
    decode_wav_bytes,
    preprocess_waveform,
)
from backend.speech.datasets.speech_commands import (
    LABELS_V1,
    LABELS_V2,
    SILENCE,
    UNKNOWN_WORDS_V1,
    UNKNOWN_WORDS_V2,
    WORDS,
)
from backend.speech.features import LogMelExtractor
from backend.speech.intelligence import (
    KeywordSpotter,
    SpeechIntelligencePipeline,
    VoiceActivityDetector,
)
from backend.speech.models.kws_cnn import build_kws_model
from backend.speech.training.kws_trainer import KWSTrainer, KWSTrainingConfig


def _make_wav_bytes(
    freq_hz: float = 440.0,
    duration_sec: float = 1.0,
    sample_rate: int = 16000,
    amplitude: float = 0.5,
    channels: int = 1,
) -> bytes:
    """Generates clean synthetic PCM-16 WAV bytes in memory."""
    num_samples = int(round(duration_sec * sample_rate))
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(channels)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        frames = bytearray()
        for i in range(num_samples):
            val = amplitude * math.sin(2.0 * math.pi * freq_hz * (i / float(sample_rate)))
            pcm = max(-32768, min(32767, int(val * 32767.0)))
            sample_bytes = struct.pack("<h", pcm)
            frames.extend(sample_bytes * channels)
        wf.writeframes(bytes(frames))
    return buf.getvalue()


class TestSpeechCommandsIntegration(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def _populate_mock_dataset(self, version: str = "v0.02") -> Path:
        ver_dir = self.root / version
        samples_spec = [
            ("yes", "spk001_nohash_0.wav", 440.0, 0.5),
            ("no", "spk002_nohash_0.wav", 660.0, 0.5),
            ("stop", "spk003_nohash_1.wav", 880.0, 0.5),
            ("marvin", "spk004_nohash_0.wav", 520.0, 0.5),   # unknown v1/v2 word
            ("backward", "spk005_nohash_0.wav", 740.0, 0.5), # unknown v2 word
            (SILENCE, "pink_noise_0.wav", 100.0, 0.0),      # silence clip
        ]
        for split in ("train", "validation", "test"):
            for word, fname, freq, amp in samples_spec:
                target = ver_dir / split / word / fname
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(_make_wav_bytes(freq_hz=freq, amplitude=amp))
        return self.root

    def test_01_dataset_versions_and_label_mapping(self):
        self.assertEqual(len(WORDS), 10)
        self.assertEqual(len(LABELS_V1), 31)
        self.assertEqual(len(LABELS_V2), 36)
        self.assertIn("backward", UNKNOWN_WORDS_V2)
        self.assertNotIn("backward", UNKNOWN_WORDS_V1)

        mgr_std = SpeechCommandsDatasetManager(data_dir=self.root, version="v0.02", label_mode="standard")
        self.assertEqual(len(mgr_std.labels), 12)

        lbl_yes, id_yes, unk_yes, sil_yes = mgr_std.map_label("yes")
        self.assertEqual(lbl_yes, "yes")
        self.assertFalse(unk_yes)
        self.assertFalse(sil_yes)
        self.assertEqual(mgr_std.id_to_label[id_yes], "yes")

        lbl_unk, _, unk_flag, sil_flag = mgr_std.map_label("backward")
        self.assertEqual(lbl_unk, UNKNOWN_LABEL)
        self.assertTrue(unk_flag)
        self.assertFalse(sil_flag)

        lbl_sil, _, unk_s, sil_s = mgr_std.map_label(SILENCE)
        self.assertEqual(lbl_sil, SILENCE)
        self.assertFalse(unk_s)
        self.assertTrue(sil_s)

        mgr_full = SpeechCommandsDatasetManager(data_dir=self.root, version="v0.01", label_mode="full")
        self.assertEqual(len(mgr_full.labels), 31)
        with self.assertRaises(ValueError):
            mgr_full.map_label("backward")

    def test_02_directory_and_tar_dataset_loading_with_caching(self):
        self._populate_mock_dataset(version="v0.02")
        mgr = SpeechCommandsDatasetManager(data_dir=self.root, version="v0.02", label_mode="standard")

        train_samples = mgr.load_split("train", use_cache=True)
        self.assertEqual(len(train_samples), 6)
        cache_file = mgr.cache_dir / "v0.02_standard_train_index.json"
        self.assertTrue(cache_file.exists())

        # Reload from cache
        cached_samples = mgr.load_split("train", use_cache=True)
        self.assertEqual(len(cached_samples), 6)

        # Verify unknown and silence metadata parsed correctly
        marvin = next(s for s in train_samples if s.label == "marvin")
        self.assertTrue(marvin.is_unknown)
        self.assertEqual(marvin.mapped_label, UNKNOWN_LABEL)
        self.assertEqual(marvin.speaker_id, "spk004")

        silence = next(s for s in train_samples if s.label == SILENCE)
        self.assertTrue(silence.is_silence)
        self.assertFalse(silence.is_unknown)

        # Verify tar.gz archive split loading works identically
        tar_dir = self.root / "tar_ds"
        ver_tar_dir = tar_dir / "v0.01"
        ver_tar_dir.mkdir(parents=True, exist_ok=True)
        tar_path = ver_tar_dir / "v0.01_test.tar.gz"
        with tarfile.open(tar_path, "w:gz") as tf:
            for rel, freq, amp in [("yes/spk9_nohash_2.wav", 440.0, 0.4), ("_silence_/bg.wav", 100.0, 0.0)]:
                raw = _make_wav_bytes(freq_hz=freq, amplitude=amp)
                ti = tarfile.TarInfo(name=rel)
                ti.size = len(raw)
                tf.addfile(ti, io.BytesIO(raw))

        mgr_tar = SpeechCommandsDatasetManager(data_dir=tar_dir, version="v0.01", label_mode="standard")
        tar_samples = mgr_tar.load_split("test", use_cache=False)
        self.assertEqual(len(tar_samples), 2)
        wave_arr, sr = mgr_tar.load_sample_audio(tar_samples[0])
        self.assertEqual(sr, TARGET_SAMPLE_RATE)
        self.assertEqual(wave_arr.shape[0], TARGET_NUM_SAMPLES)

    def test_03_audio_sampling_rate_resampling_and_normalization(self):
        # 8 kHz stereo short clip (0.5s) -> should resample to 16 kHz mono and pad to 16000 samples
        wav_8k_stereo = _make_wav_bytes(freq_hz=300.0, duration_sec=0.5, sample_rate=8000, amplitude=0.4, channels=2)
        waveform, sr = decode_wav_bytes(wav_8k_stereo, target_sr=TARGET_SAMPLE_RATE)
        self.assertEqual(sr, 16000)
        self.assertEqual(waveform.ndim, 1)
        self.assertAlmostEqual(len(waveform), 8000, delta=2)

        processed = preprocess_waveform(waveform, target_samples=TARGET_NUM_SAMPLES, peak_normalize=True)
        self.assertEqual(processed.shape, (16000,))
        self.assertAlmostEqual(float(np.max(np.abs(processed))), 1.0, places=3)

    def test_04_missing_dataset_and_invalid_audio_handling(self):
        mgr = SpeechCommandsDatasetManager(data_dir=self.root / "does_not_exist", version="v0.02")
        with self.assertRaises(DatasetNotFoundError):
            mgr.load_split("train")

        with self.assertRaises(AudioLoadError):
            decode_wav_bytes(b"")

        with self.assertRaises(AudioLoadError):
            decode_wav_bytes(b"NOT_A_WAV_HEADER_CORRUPTED_BYTES")

        # Valid WAV header with 0 audio frames must raise AudioLoadError
        buf = io.BytesIO()
        with wave.open(buf, "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(16000)
            wf.writeframes(b"")
        with self.assertRaises(AudioLoadError):
            decode_wav_bytes(buf.getvalue())

    def test_05_unknown_word_and_silence_classification(self):
        vad = VoiceActivityDetector(silence_db_threshold=-42.0)
        silent_wave = np.zeros(16000, dtype=np.float32)
        speech_wave = np.sin(2.0 * np.pi * 440.0 * np.arange(16000) / 16000.0).astype(np.float32) * 0.4

        self.assertTrue(vad.analyze(silent_wave).is_silence)
        self.assertTrue(vad.analyze(speech_wave).is_speech)

        # Unloaded KeywordSpotter cleanly distinguishes silence vs speech (_unknown_) without fake predictions
        spotter = KeywordSpotter(checkpoint_path=None)
        sil_pred = spotter.predict_wav_bytes(_make_wav_bytes(amplitude=0.0))
        self.assertTrue(sil_pred.is_silence)
        self.assertEqual(sil_pred.label, SILENCE)

        unk_pred = spotter.predict_wav_bytes(_make_wav_bytes(amplitude=0.4))
        self.assertTrue(unk_pred.is_unknown)
        self.assertEqual(unk_pred.label, UNKNOWN_LABEL)
        self.assertFalse(unk_pred.model_loaded)

    def test_06_lightweight_kws_training_eval_and_checkpoint_reload(self):
        self._populate_mock_dataset(version="v0.02")
        mgr = SpeechCommandsDatasetManager(data_dir=self.root, version="v0.02", label_mode="standard")

        extractor = LogMelExtractor()
        feats = extractor(np.zeros(16000, dtype=np.float32))
        self.assertEqual(feats.ndim, 3)
        self.assertEqual(feats.shape[0], 1)
        self.assertEqual(feats.shape[1], 40)

        # Verify replaceable model factory
        model = build_kws_model("ds_cnn", num_classes=len(mgr.labels), labels=mgr.labels, base_channels=16)
        logits = model(feats.unsqueeze(0))
        self.assertEqual(logits.shape, (1, len(mgr.labels)))

        ckpt_dir = self.root / "checkpoints"
        trainer = KWSTrainer(
            config=KWSTrainingConfig(
                version="v0.02",
                epochs=2,
                batch_size=2,
                base_channels=16,
                augment_noise=False,
                device="cpu",
            ),
            checkpoint_dir=ckpt_dir,
        )
        res = trainer.train(mgr, save_name="test_kws")
        self.assertEqual(res["status"], "COMPLETED")
        self.assertIsNotNone(res["checkpoint_path"])
        self.assertTrue(Path(res["checkpoint_path"]).exists())
        self.assertIsNotNone(res["test_metrics"])
        self.assertEqual(len(res["test_metrics"]["confusion_matrix"]), 12)

        # Load checkpoint into KeywordSpotter and run inference
        pipeline = SpeechIntelligencePipeline(checkpoint_path=res["checkpoint_path"])
        self.assertTrue(pipeline.get_capabilities()["kws_model_loaded"])
        audio_res = pipeline.process_audio_command(_make_wav_bytes(freq_hz=440.0, amplitude=0.5), language="en-US")
        self.assertTrue(audio_res["kws_applied"])
        self.assertIn(audio_res["prediction"]["label"], mgr.labels)

    def test_07_existing_jarvis_voice_pipeline_and_multilingual_separation(self):
        status = voice_service.get_status()
        self.assertIn("engine", status)
        self.assertIn("speech_intelligence", status)
        self.assertIn("yes", status["speech_intelligence"]["english_kws_commands"])

        # Transcript routing
        res_en = voice_service.analyze_transcript("hey jarvis stop", language="en-US")
        self.assertTrue(res_en["wake_word"]["detected"])
        self.assertEqual(res_en["wake_word"]["wake_word"], "hey jarvis")

        res_kw = voice_service.analyze_transcript("stop", language="en-US")
        self.assertEqual(res_kw["intent"]["intent"], "VOICE_OR_TASK_STOP")

        # Multilingual protection: Odia (`or-IN`) and Hindi (`hi-IN`) must NOT run through English KWS
        wav = _make_wav_bytes(amplitude=0.4)
        res_odia = voice_service.analyze_audio_command(wav, language="or-IN")
        self.assertFalse(res_odia["kws_applied"])
        self.assertEqual(res_odia["stt"]["language"], "or-IN")

        res_hindi = voice_service.analyze_audio_command(wav, language="hi-IN")
        self.assertFalse(res_hindi["kws_applied"])


if __name__ == "__main__":
    unittest.main()
