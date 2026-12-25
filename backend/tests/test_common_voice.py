"""
Quality Assurance tests for JARVIS Common Voice 7.0 Single Word Target Segment integration.

Covers:
1. Genuine MP3 encoding/decoding & 16 kHz mono resampling + corrupt MP3 error handling
2. Transcript normalization, digit (0-9) & Yes/No mapping across English and Odia
3. Odia & English strict sample filtering (and not assuming Hindi exists)
4. CommonVoiceInspector TSV parsing, speaker-id exclusion, missing metadata,
   corrupted MP3 detection, MD5 duplicate detection, and CC0-1.0 attribution
5. Independent Digit and Yes/No recognizers, checkpoint reload, and evaluator metrics
6. Preflight disk/credential validation without bypassing auth
7. Dataset registry isolation, Google Speech Commands compatibility, and backend startup
"""

from __future__ import annotations

import csv
import io
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import av
import numpy as np

from backend.speech.common_voice_module import (
    CommonVoiceEvaluator,
    CommonVoiceTargetDataset,
    CommonVoiceTargetRecognizer,
    TargetWordMapper,
)
from backend.speech.datasets.common_voice import (
    COMMON_VOICE_DATASET_ID,
    CommonVoiceAudioDecodeError,
    CommonVoiceAuthError,
    CommonVoiceInspector,
    CommonVoiceManager,
    decode_common_voice_audio,
)
from backend.speech.datasets.loader import TARGET_NUM_SAMPLES, TARGET_SAMPLE_RATE
from backend.speech.datasets.registry import dataset_registry


def _write_mp3_file(path: Path, freq_hz: float = 440.0, duration_sec: float = 0.6, sr: int = 24000) -> None:
    """Encodes a genuine synthetic sine-wave MP3 file using PyAV."""
    path.parent.mkdir(parents=True, exist_ok=True)
    t = np.linspace(0, duration_sec, int(sr * duration_sec), endpoint=False)
    samples = (0.5 * np.sin(2.0 * np.pi * freq_hz * t)).astype(np.float32)

    with av.open(str(path), mode="w", format="mp3") as container:
        stream = container.add_stream("mp3", rate=sr)
        stream.layout = "mono"
        frame_size = 1152
        for start in range(0, len(samples), frame_size):
            chunk = samples[start : start + frame_size]
            frame = av.AudioFrame.from_ndarray(chunk.reshape(1, -1), format="fltp", layout="mono")
            frame.rate = sr
            for packet in stream.encode(frame):
                container.mux(packet)
        for packet in stream.encode(None):
            container.mux(packet)


class TestCommonVoiceIntegration(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name) / "cv_root"
        self.corpus_dir = self.root / "cv-corpus-7.0-singleword"

    def tearDown(self):
        self._tmp.cleanup()

    def _build_fixture_corpus(self) -> None:
        # English clips (with 1 valid digit, 1 valid yes, 1 duplicate MP3, 1 corrupt MP3, 1 unindexed MP3)
        en_dir = self.corpus_dir / "en"
        en_clips = en_dir / "clips"
        _write_mp3_file(en_clips / "en_one.mp3", freq_hz=440.0)
        _write_mp3_file(en_clips / "en_yes.mp3", freq_hz=550.0)
        # Duplicate byte-identical MP3
        (en_clips / "en_dup.mp3").write_bytes((en_clips / "en_one.mp3").read_bytes())
        # Corrupt MP3
        (en_clips / "en_corrupt.mp3").write_bytes(b"NOT_AN_MP3_STREAM")
        # Unindexed MP3 (missing TSV metadata)
        _write_mp3_file(en_clips / "en_orphan.mp3", freq_hz=660.0)

        en_dir.mkdir(parents=True, exist_ok=True)
        with open(en_dir / "validated.tsv", "w", encoding="utf-8", newline="") as fh:
            writer = csv.writer(fh, delimiter="\t")
            writer.writerow(["client_id", "path", "sentence", "locale"])
            writer.writerow(["secret_speaker_1", "en_one.mp3", "one", "en"])
            writer.writerow(["secret_speaker_2", "en_yes.mp3", "Yes!", "en"])
            writer.writerow(["secret_speaker_3", "en_dup.mp3", "one", "en"])
            writer.writerow(["secret_speaker_4", "en_corrupt.mp3", "two", "en"])
            writer.writerow(["secret_speaker_5", "en_missing_audio.mp3", "no", "en"])

        # Odia clips (`or`)
        or_dir = self.corpus_dir / "or"
        or_clips = or_dir / "clips"
        _write_mp3_file(or_clips / "or_two.mp3", freq_hz=330.0)
        _write_mp3_file(or_clips / "or_no.mp3", freq_hz=720.0)
        or_dir.mkdir(parents=True, exist_ok=True)
        with open(or_dir / "train.tsv", "w", encoding="utf-8", newline="") as fh:
            writer = csv.writer(fh, delimiter="\t")
            writer.writerow(["client_id", "path", "sentence", "locale"])
            writer.writerow(["odia_speaker_1", "or_two.mp3", "ଦୁଇ", "or"])
            writer.writerow(["odia_speaker_2", "or_no.mp3", "ନା", "or"])

    def test_01_mp3_decoding_and_corrupt_rejection(self):
        mp3_path = self.root / "tone.mp3"
        _write_mp3_file(mp3_path, freq_hz=440.0, duration_sec=0.5, sr=24000)

        waveform, sr, dur = decode_common_voice_audio(mp3_path, target_sr=TARGET_SAMPLE_RATE)
        self.assertEqual(sr, TARGET_SAMPLE_RATE)
        self.assertGreater(dur, 0.4)
        self.assertEqual(waveform.dtype, np.float32)
        self.assertLessEqual(float(np.max(np.abs(waveform))), 1.0)

        corrupt_path = self.root / "bad.mp3"
        corrupt_path.write_bytes(b"corrupt_mp3_bytes")
        with self.assertRaises(CommonVoiceAudioDecodeError):
            decode_common_voice_audio(corrupt_path)

    def test_02_transcript_mapping_digits_and_yes_no_multilingual(self):
        mapper = TargetWordMapper()
        self.assertEqual(mapper.map_transcript("Zero", language="en", task="digits").label, "digit_0")
        self.assertEqual(mapper.map_transcript("9", language="en", task="digits").label, "digit_9")
        self.assertEqual(mapper.map_transcript("Yes!", language="en", task="yes_no").label, "yes")
        self.assertEqual(mapper.map_transcript("no.", language="en", task="yes_no").label, "no")

        # Odia digits & yes/no
        self.assertEqual(mapper.map_transcript("ଏକ", language="or", task="digits").label, "digit_1")
        self.assertEqual(mapper.map_transcript("୫", language="or", task="digits").label, "digit_5")
        self.assertEqual(mapper.map_transcript("ହଁ", language="or", task="yes_no").label, "yes")
        self.assertEqual(mapper.map_transcript("ନାହିଁ", language="or", task="yes_no").label, "no")

        # Task isolation: 'yes' does not match digits-only task
        self.assertFalse(mapper.map_transcript("yes", language="en", task="digits").matched)

    def test_03_inspector_inventory_privacy_duplicates_and_no_hindi_assumption(self):
        self._build_fixture_corpus()
        inspector = CommonVoiceInspector(root_dir=self.root)
        inv = inspector.generate_inventory(check_audio=True, compute_hashes=True)

        self.assertTrue(inv["odia_available"])
        self.assertTrue(inv["english_available"])
        # Hindi was NOT added in the fixture and must NOT be assumed to exist
        self.assertFalse(inv["hindi_available"])
        self.assertEqual(sorted(inv["languages_detected"]), ["en", "or"])

        # Validation caught corrupt, missing audio, unindexed metadata, and duplicate MD5
        self.assertEqual(inv["validation"]["corrupted_count"], 1)
        self.assertEqual(inv["validation"]["missing_audio_count"], 1)
        self.assertEqual(inv["validation"]["missing_metadata_count"], 1)
        self.assertEqual(inv["validation"]["duplicate_audio_count"], 1)

        # Attribution & non-identification checks
        notice = (self.root / "metadata" / "ATTRIBUTION_CC0_1_0.md").read_text(encoding="utf-8")
        self.assertIn("CC0-1.0", notice)
        inv_text = (self.root / "metadata" / "dataset_inventory.json").read_text(encoding="utf-8")
        self.assertNotIn("secret_speaker_1", inv_text)
        self.assertNotIn("odia_speaker_1", inv_text)

    def test_04_language_separation_classifiers_and_evaluation(self):
        self._build_fixture_corpus()
        inspector = CommonVoiceInspector(root_dir=self.root)
        records, _ = inspector.collect_records(check_audio=True, compute_hashes=False)

        # Keep only decodable clips for dataset evaluation test
        valid_records = [r for r in records if not r.clip_rel_path.endswith("corrupt.mp3")]

        en_digits = CommonVoiceTargetDataset(valid_records, task="digits", languages=["en"])
        or_digits = CommonVoiceTargetDataset(valid_records, task="digits", languages=["or"])
        en_yesno = CommonVoiceTargetDataset(valid_records, task="yes_no", languages=["en"])
        or_yesno = CommonVoiceTargetDataset(valid_records, task="yes_no", languages=["or"])

        self.assertEqual(len(en_digits), 2)  # en_one + en_dup
        self.assertEqual(len(or_digits), 1)  # or_two
        self.assertEqual(len(en_yesno), 1)   # en_yes
        self.assertEqual(len(or_yesno), 1)   # or_no

        sample = or_digits[0]
        self.assertEqual(sample["label"], "digit_2")
        self.assertEqual(sample["language"], "or")
        self.assertEqual(tuple(sample["waveform"].shape), (TARGET_NUM_SAMPLES,))
        self.assertEqual(sample["features"].ndim, 3)

        # Independent Digit (10-class) and Yes/No (2-class) recognizers + checkpoint round-trip
        digit_rec = CommonVoiceTargetRecognizer(task="digits")
        self.assertFalse(digit_rec.predict_audio_file(valid_records[0].audio_path).model_loaded)
        digit_rec.initialize_untrained_model()
        ckpt = digit_rec.save_checkpoint(self.root / "checkpoints" / "digits.pt")

        reloaded = CommonVoiceTargetRecognizer(task="digits")
        reloaded.load_checkpoint(ckpt)
        pred = reloaded.predict_audio_file(sample["audio_path"], language="or")
        self.assertTrue(pred.model_loaded)
        self.assertEqual(len(pred.scores), 10)

        yn_rec = CommonVoiceTargetRecognizer(task="yes_no")
        yn_rec.initialize_untrained_model()
        evaluator = CommonVoiceEvaluator()
        align_report = evaluator.evaluate_transcript_alignment(valid_records, task="all")
        self.assertEqual(align_report["transcript_alignment_rate"], 1.0)
        eval_report = evaluator.evaluate_classifier(yn_rec, en_yesno)
        self.assertEqual(eval_report["num_samples"], 1)
        self.assertEqual(eval_report["labels"], ["yes", "no"])

    def test_05_preflight_blocks_missing_mdc_api_key_without_bypass(self):
        mgr = CommonVoiceManager(root_dir=self.root, dataset_id=COMMON_VOICE_DATASET_ID)
        with patch.dict(os.environ, {"MDC_API_KEY": ""}, clear=False):
            pre = mgr.preflight_check(check_remote=False)
            self.assertFalse(pre["mdc_api_key_configured"])
            self.assertFalse(pre["ready_to_download"])
            with self.assertRaises(CommonVoiceAuthError):
                mgr.download_and_extract()

    def test_06_registry_isolation_and_backend_compatibility(self):
        items = {d["key"]: d for d in dataset_registry.list_datasets()}
        self.assertIn("google_speech_commands", items)
        self.assertIn("common_voice_7_0_single_word", items)
        cv = items["common_voice_7_0_single_word"]
        self.assertFalse(cv["speaker_identification_allowed"])
        self.assertFalse(cv["auto_download_on_startup"])
        self.assertFalse(cv["auto_train_on_startup"])

        # FastAPI backend must import cleanly without downloading or auto-training Common Voice
        from backend.app import app

        self.assertIsNotNone(app)


if __name__ == "__main__":
    unittest.main()
