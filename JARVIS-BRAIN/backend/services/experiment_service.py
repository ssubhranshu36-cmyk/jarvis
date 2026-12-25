"""
JARVIS-BRAIN: Experiment Tracking Service
Catalogues runs, hyperparameter diffs, and training logs.
"""

import json
from pathlib import Path
from datetime import datetime
from typing import Dict, Any, List, Optional

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
EXPERIMENTS_DIR = ROOT_DIR / "experiments"

class ExperimentService:
    def __init__(self, exp_dir: Optional[Path] = None):
        self.exp_dir = Path(exp_dir) if exp_dir else EXPERIMENTS_DIR
        self.exp_dir.mkdir(parents=True, exist_ok=True)

    def list_experiments(self) -> List[Dict[str, Any]]:
        runs = []
        if not self.exp_dir.exists():
            return runs

        for d in self.exp_dir.iterdir():
            if not d.is_dir() or d.name.startswith((".", "__")):
                continue

            config_file = d / "run_config.json"
            meta = {}
            if config_file.exists():
                try:
                    with open(config_file, "r", encoding="utf-8") as f:
                        meta = json.load(f)
                except Exception:
                    pass

            log_file = d / "training.log"
            log_lines = 0
            if log_file.exists():
                try:
                    with open(log_file, "r", encoding="utf-8") as f:
                        log_lines = sum(1 for _ in f)
                except Exception:
                    pass

            runs.append({
                "run_id": d.name,
                "path": str(d.resolve()),
                "status": meta.get("status", "ARCHIVED"),
                "started_at": meta.get("started_at"),
                "stopped_at": meta.get("stopped_at"),
                "final_step": meta.get("final_step", 0),
                "log_lines": log_lines,
                "learning_rate": meta.get("training_config", {}).get("learning_rate"),
                "batch_size": meta.get("training_config", {}).get("batch_size"),
                "optimizer": meta.get("training_config", {}).get("optimizer"),
                "model_name": meta.get("model_config", {}).get("model_name", "JARVIS-Core")
            })

        runs.sort(key=lambda r: r.get("started_at") or "", reverse=True)
        return runs

    def get_details(self, run_id: str) -> Dict[str, Any]:
        target = self.exp_dir / run_id
        if not target.exists():
            return {"error": f"Experiment run '{run_id}' not found."}

        meta = {}
        config_file = target / "run_config.json"
        if config_file.exists():
            try:
                with open(config_file, "r", encoding="utf-8") as f:
                    meta = json.load(f)
            except Exception as e:
                meta = {"read_error": str(e)}

        logs = []
        log_file = target / "training.log"
        if log_file.exists():
            try:
                with open(log_file, "r", encoding="utf-8") as f:
                    logs = [l.strip() for l in f.readlines()[-150:]]
            except Exception as e:
                logs = [f"Log read error: {e}"]

        return {
            "run_id": run_id,
            "metadata": meta,
            "logs": logs
        }

    def compare_runs(self, run_a: str, run_b: str) -> Dict[str, Any]:
        det_a = self.get_details(run_a)
        det_b = self.get_details(run_b)

        if "error" in det_a:
            return det_a
        if "error" in det_b:
            return det_b

        cfg_a = det_a.get("metadata", {}).get("training_config", {})
        cfg_b = det_b.get("metadata", {}).get("training_config", {})

        all_keys = sorted(set(list(cfg_a.keys()) + list(cfg_b.keys())))
        comparison = []
        for k in all_keys:
            v_a = cfg_a.get(k, "N/A")
            v_b = cfg_b.get(k, "N/A")
            comparison.append({
                "parameter": k,
                "run_a": v_a,
                "run_b": v_b,
                "matches": v_a == v_b
            })

        return {
            "run_a": run_a,
            "run_b": run_b,
            "comparison": comparison
        }

experiment_service = ExperimentService()
