"""
CLI Entry Point for Manual Speech Commands Dataset Management & KWS Training.

Usage examples (from repository root):
  python -m backend.speech.cli info --version v0.02
  python -m backend.speech.cli download --version v0.02 --splits train validation test
  python -m backend.speech.cli train --version v0.02 --epochs 10 --batch-size 32
"""

from __future__ import annotations

import argparse
import json

from backend.core.config import settings
from backend.speech.datasets.acquisition import SpeechCommandsAcquirer
from backend.speech.datasets.loader import SpeechCommandsDatasetManager, SUPPORTED_SPLITS
from backend.speech.training.kws_trainer import KWSTrainer, KWSTrainingConfig


def main() -> None:
    parser = argparse.ArgumentParser(description="JARVIS Speech Commands Dataset & KWS CLI")
    sub = parser.add_subparsers(dest="command", required=True)

    p_acq = sub.add_parser("acquire", help="Download repo files, all 6 archives, extract, and validate")
    p_acq.add_argument("--data-dir", default=settings.SPEECH_DATA_DIR)
    p_acq.add_argument("--force", action="store_true")
    p_acq.add_argument("--skip-validate", action="store_true")

    p_val = sub.add_parser("validate", help="Validate extracted v0.01 and v0.02 datasets")
    p_val.add_argument("--data-dir", default=settings.SPEECH_DATA_DIR)
    p_val.add_argument("--fast", action="store_true", help="Skip per-WAV header/hash inspection")

    p_info = sub.add_parser("info", help="Show dataset configuration and local readiness")
    p_info.add_argument("--version", default=settings.SPEECH_DATASET_VERSION, choices=["v0.01", "v0.02"])
    p_info.add_argument("--data-dir", default=settings.SPEECH_DATA_DIR)
    p_info.add_argument("--label-mode", default="standard", choices=["standard", "full"])

    p_dl = sub.add_parser("download", help="Manually download Speech Commands archives")
    p_dl.add_argument("--version", default=settings.SPEECH_DATASET_VERSION, choices=["v0.01", "v0.02"])
    p_dl.add_argument("--data-dir", default=settings.SPEECH_DATA_DIR)
    p_dl.add_argument("--splits", nargs="+", default=list(SUPPORTED_SPLITS), choices=list(SUPPORTED_SPLITS))
    p_dl.add_argument("--force", action="store_true")

    p_tr = sub.add_parser("train", help="Manually train and evaluate lightweight KWS CNN")
    p_tr.add_argument("--version", default=settings.SPEECH_DATASET_VERSION, choices=["v0.01", "v0.02"])
    p_tr.add_argument("--data-dir", default=settings.SPEECH_DATA_DIR)
    p_tr.add_argument("--label-mode", default="standard", choices=["standard", "full"])
    p_tr.add_argument("--epochs", type=int, default=10)
    p_tr.add_argument("--batch-size", type=int, default=32)
    p_tr.add_argument("--lr", type=float, default=1e-3)
    p_tr.add_argument("--max-train", type=int, default=None)
    p_tr.add_argument("--max-val", type=int, default=None)
    p_tr.add_argument("--max-test", type=int, default=None)
    p_tr.add_argument("--save-name", default="kws_latest")

    args = parser.parse_args()

    if args.command == "acquire":
        acq = SpeechCommandsAcquirer(root_dir=args.data_dir)
        repo_res = acq.download_repository_files(force=args.force)
        arch_res = acq.download_all_archives()
        ext_res = acq.extract_all_archives(force=args.force)
        val_res = None if args.skip_validate else acq.validate_all_splits(deep_wav_check=True)
        print(json.dumps({
            "repository": repo_res,
            "archives": arch_res,
            "extraction": ext_res,
            "validation_summary": val_res["validation"]["versions"] if val_res else None,
        }, indent=2))
    elif args.command == "validate":
        acq = SpeechCommandsAcquirer(root_dir=args.data_dir)
        manifest = acq.validate_all_splits(deep_wav_check=not args.fast)
        print(json.dumps(manifest["validation"], indent=2))
    elif args.command == "info":
        mgr = SpeechCommandsDatasetManager(
            data_dir=args.data_dir, version=args.version, label_mode=args.label_mode
        )
        print(json.dumps(mgr.get_dataset_info(), indent=2))
    elif args.command == "download":
        mgr = SpeechCommandsDatasetManager(data_dir=args.data_dir, version=args.version)
        res = mgr.download(splits=args.splits, force=args.force)
        print(json.dumps({"downloaded": res}, indent=2))
    elif args.command == "train":
        mgr = SpeechCommandsDatasetManager(
            data_dir=args.data_dir, version=args.version, label_mode=args.label_mode
        )
        cfg = KWSTrainingConfig(
            version=args.version,
            label_mode=args.label_mode,
            epochs=args.epochs,
            batch_size=args.batch_size,
            learning_rate=args.lr,
        )
        trainer = KWSTrainer(config=cfg)
        result = trainer.train(
            dataset_manager=mgr,
            max_train_samples=args.max_train,
            max_val_samples=args.max_val,
            max_test_samples=args.max_test,
            save_name=args.save_name,
        )
        print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
