"""
Comprehensive Unit Test Suite for JARVIS-BRAIN
Tests model architecture, random initialization verification, custom BPE tokenizer,
training state machine, checkpoint manager, evaluation metrics, and FastAPI router.
"""

import unittest
import os
import shutil
import tempfile
import torch
import yaml
from pathlib import Path

# Add project root to path
import sys
brain_root = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(brain_root))

from model.architecture import JarvisTransformer, calculate_model_parameters
from model.initialization import initialize_model_weights, verify_random_weights
from tokenizer.tokenizer_trainer import BPETokenizerTrainer
from tokenizer.tokenizer_loader import JarvisTokenizer
from training.training_controller import TrainingController, TrainingState
from training.checkpoint_manager import CheckpointManager
from evaluation.metrics import compute_cross_entropy_loss, compute_perplexity, compute_token_accuracy


class TestJarvisModel(unittest.TestCase):
    """Verifies transformer model architecture and random initialization guarantees."""

    def setUp(self):
        self.tiny_config = {
            "vocab_size": 256,
            "hidden_size": 128,
            "num_hidden_layers": 2,
            "num_attention_heads": 4,
            "num_key_value_heads": 2,
            "intermediate_size": 344,
            "max_position_embeddings": 128,
            "rms_norm_eps": 1e-5,
            "rope_theta": 10000.0,
            "initializer_range": 0.02
        }

    def test_parameter_calculation(self):
        calc = calculate_model_parameters(self.tiny_config)
        self.assertIn("total_parameters", calc)
        self.assertIn("non_embedding_parameters", calc)
        self.assertGreater(calc["total_parameters"], 0)
        self.assertEqual(calc["num_layers"], 2)

    def test_model_forward_pass_and_loss(self):
        model = JarvisTransformer(self.tiny_config)
        initialize_model_weights(model, self.tiny_config["initializer_range"])
        
        batch_size = 2
        seq_len = 16
        input_ids = torch.randint(0, 256, (batch_size, seq_len))
        targets = torch.randint(0, 256, (batch_size, seq_len))

        # Forward without targets
        logits, loss = model(input_ids)
        self.assertIsNone(loss)
        self.assertEqual(logits.shape, (batch_size, seq_len, 256))

        # Forward with targets
        logits, loss = model(input_ids, targets=targets)
        self.assertIsNotNone(loss)
        self.assertGreater(loss.item(), 0.0)

    def test_random_weights_verification(self):
        """Strict test: confirms weights are randomly initialized and not pretrained."""
        model = JarvisTransformer(self.tiny_config)
        initialize_model_weights(model, self.tiny_config["initializer_range"])
        
        verification = verify_random_weights(model)
        self.assertTrue(verification["verified_random"])
        self.assertEqual(verification["pretrained_weights_detected"], False)
        self.assertEqual(verification["zero_pretrained_guarantee"], "100% Random Weight Initialization")


class TestJarvisTokenizer(unittest.TestCase):
    """Verifies custom Byte-Pair Encoding tokenizer training, encoding, and decoding."""

    def setUp(self):
        self.test_dir = tempfile.mkdtemp()
        self.corpus_path = os.path.join(self.test_dir, "corpus.txt")
        self.save_dir = os.path.join(self.test_dir, "saved_tok")
        
        with open(self.corpus_path, "w", encoding="utf-8") as f:
            f.write("jarvis is an autonomous local artificial intelligence system.\n"
                    "jarvis executes local operations with deep precision.\n"
                    "local transformer architectures train from scratch.\n")

    def tearDown(self):
        shutil.rmtree(self.test_dir, ignore_errors=True)

    def test_train_and_encode_decode(self):
        trainer = BPETokenizerTrainer(vocab_size=280)
        res = trainer.train_from_files([self.corpus_path], output_dir=self.save_dir)
        
        self.assertTrue(res["success"])
        self.assertGreater(res["vocab_size"], 0)

        # Load trained tokenizer
        tok = JarvisTokenizer(self.save_dir)
        text = "jarvis is local"
        token_ids = tok.encode(text, add_special_tokens=False)
        self.assertIsInstance(token_ids, list)
        self.assertGreater(len(token_ids), 0)

        decoded = tok.decode(token_ids, skip_special_tokens=True)
        self.assertEqual(decoded, text)

        # Test special tokens
        token_ids_special = tok.encode(text, add_special_tokens=True)
        self.assertEqual(token_ids_special[0], tok.bos_token_id)
        self.assertEqual(token_ids_special[-1], tok.eos_token_id)


class TestTrainingController(unittest.TestCase):
    """Verifies thread-safe state machine and strict manual control guarantees."""

    def setUp(self):
        self.controller = TrainingController()

    def test_initial_state_strictly_idle(self):
        """Strict requirement: Controller MUST start in IDLE state. Never automatically training."""
        self.assertEqual(self.controller.get_state(), TrainingState.IDLE)
        telemetry = self.controller.get_telemetry()
        self.assertEqual(telemetry["status"], "IDLE")
        self.assertEqual(telemetry["step"], 0)
        self.assertEqual(telemetry["epoch"], 0)
        self.assertEqual(telemetry["current_loss"], "N/A")

    def test_state_transitions(self):
        # Cannot pause when idle
        with self.assertRaises(RuntimeError):
            self.controller.pause()

        # Cannot resume when idle
        with self.assertRaises(RuntimeError):
            self.controller.resume()

        # Can request stop
        self.controller.request_stop()
        self.assertEqual(self.controller.get_state(), TrainingState.STOPPED)

        # Reset to idle
        self.controller.reset()
        self.assertEqual(self.controller.get_state(), TrainingState.IDLE)


class TestCheckpointManager(unittest.TestCase):
    """Verifies atomic checkpoint snapshots and disk-only tracking."""

    def setUp(self):
        self.test_dir = tempfile.mkdtemp()
        self.cp_manager = CheckpointManager(checkpoints_dir=self.test_dir)
        self.tiny_config = {
            "vocab_size": 64,
            "hidden_size": 32,
            "num_hidden_layers": 1,
            "num_attention_heads": 2,
            "num_key_value_heads": 1,
            "intermediate_size": 64,
            "max_position_embeddings": 32,
            "rms_norm_eps": 1e-5,
            "rope_theta": 10000.0,
            "initializer_range": 0.02
        }
        self.model = JarvisTransformer(self.tiny_config)

    def tearDown(self):
        shutil.rmtree(self.test_dir, ignore_errors=True)

    def test_save_list_and_delete_checkpoint(self):
        # Save
        res = self.cp_manager.save_checkpoint(
            model=self.model,
            step=100,
            epoch=1,
            loss=2.4512,
            metrics={"perplexity": 11.60},
            config=self.tiny_config
        )
        self.assertTrue(res["saved"])
        cp_id = res["checkpoint_id"]

        # List
        checkpoints = self.cp_manager.list_checkpoints()
        self.assertEqual(len(checkpoints), 1)
        self.assertEqual(checkpoints[0]["step"], 100)
        self.assertAlmostEqual(checkpoints[0]["loss"], 2.4512, places=4)

        # Load
        loaded = self.cp_manager.load_checkpoint(cp_id, self.model)
        self.assertEqual(loaded["step"], 100)

        # Delete
        del_res = self.cp_manager.delete_checkpoint(cp_id)
        self.assertTrue(del_res["deleted"])
        self.assertEqual(len(self.cp_manager.list_checkpoints()), 0)


class TestEvaluationMetrics(unittest.TestCase):
    """Verifies loss, perplexity, and token accuracy calculation functions."""

    def test_metrics(self):
        batch = 2
        seq = 4
        vocab = 10
        logits = torch.randn(batch, seq, vocab)
        targets = torch.randint(0, vocab, (batch, seq))

        ce_loss = compute_cross_entropy_loss(logits, targets)
        self.assertGreater(ce_loss, 0.0)

        perp = compute_perplexity(ce_loss)
        self.assertAlmostEqual(perp, float(torch.exp(torch.tensor(ce_loss))), places=2)

        acc = compute_token_accuracy(logits, targets)
        self.assertGreaterEqual(acc, 0.0)
        self.assertLessEqual(acc, 100.0)


if __name__ == "__main__":
    unittest.main()
