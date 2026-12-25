"""
CLI Entry Point for Mozilla Common Voice 7.0 Single Word Target Segment Integration.

Usage examples (from repository root):
  python -m backend.speech.common_voice_cli preflight
  python -m backend.speech.common_voice_cli acquire
  python -m backend.speech.common_voice_cli inspect
  python -m backend.speech.common_voice_cli registry
"""

from __future__ import annotations

import argparse
import json

from backend.core.config import settings
from backend.speech.datasets.common_voice import CommonVoiceInspector, CommonVoiceManager
from backend.speech.datasets.registry import dataset_registry


def main() -> None:
    parser = argparse.ArgumentParser(
        description="JARVIS Mozilla Common Voice 7.0 Single Word Target Segment CLI"
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_pre = sub.add_parser("preflight", help="Check SDK, local files, disk space, MDC_API_KEY, and remote details")
    p_pre.add_argument("--data-dir", default=settings.COMMON_VOICE_DATA_DIR)
    p_pre.add_argument("--dataset-id", default=settings.COMMON_VOICE_DATASET_ID)
    p_pre.add_argument("--no-remote", action="store_true")

    p_acq = sub.add_parser("acquire", help="Download and extract dataset via Mozilla Data Collective SDK")
    p_acq.add_argument("--data-dir", default=settings.COMMON_VOICE_DATA_DIR)
    p_acq.add_argument("--dataset-id", default=settings.COMMON_VOICE_DATASET_ID)
    p_acq.add_argument("--overwrite-existing", action="store_true")
    p_acq.add_argument("--overwrite-extracted", action="store_true")

    p_ins = sub.add_parser("inspect", help="Inspect extracted TSV/MP3 dataset and write dataset_inventory.json")
    p_ins.add_argument("--data-dir", default=settings.COMMON_VOICE_DATA_DIR)
    p_ins.add_argument("--fast", action="store_true", help="Skip PyAV MP3 frame decoding and MD5 hashing")

    sub.add_parser("registry", help="List all registered JARVIS speech datasets")

    args = parser.parse_args()

    if args.command == "preflight":
        mgr = CommonVoiceManager(root_dir=args.data_dir, dataset_id=args.dataset_id)
        print(json.dumps(mgr.preflight_check(check_remote=not args.no_remote), indent=2))
    elif args.command == "acquire":
        mgr = CommonVoiceManager(root_dir=args.data_dir, dataset_id=args.dataset_id)
        res = mgr.download_and_extract(
            overwrite_existing=args.overwrite_existing,
            overwrite_extracted=args.overwrite_extracted,
        )
        print(json.dumps(res, indent=2))
    elif args.command == "inspect":
        insp = CommonVoiceInspector(root_dir=args.data_dir)
        inv = insp.generate_inventory(check_audio=not args.fast, compute_hashes=not args.fast)
        print(json.dumps(inv, indent=2, ensure_ascii=False))
    elif args.command == "registry":
        print(json.dumps({"datasets": dataset_registry.list_datasets()}, indent=2))


if __name__ == "__main__":
    main()
