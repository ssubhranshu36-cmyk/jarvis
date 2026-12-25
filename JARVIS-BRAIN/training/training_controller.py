"""
JARVIS-BRAIN: Training Controller & State Machine
Enforces Rule 4, 9 & 10:
- NEVER automatically starts training.
- Operates strictly on user manual commands: Start, Pause, Resume, Stop.
- Broadcasts real-time step loss, lr, epoch, and system utilization.
"""

import os
import sys
import time
import json
import psutil
from pathlib import Path
from datetime import datetime
from typing import Dict, Any, List, Optional, Callable
import torch

class TrainingState:
    IDLE = "IDLE"
    RUNNING = "RUNNING"
    PAUSED = "PAUSED"
    STOPPED = "STOPPED"

class TrainingController:
    STATE_IDLE = TrainingState.IDLE
    STATE_RUNNING = TrainingState.RUNNING
    STATE_PAUSED = TrainingState.PAUSED
    STATE_STOPPED = TrainingState.STOPPED

    def __init__(self, root_dir: Optional[Path] = None):
        self.root_dir = Path(root_dir) if root_dir else Path(__file__).resolve().parent.parent
        self.experiments_dir = self.root_dir / "experiments"
        self.checkpoints_dir = self.root_dir / "checkpoints"
        self.experiments_dir.mkdir(parents=True, exist_ok=True)
        self.checkpoints_dir.mkdir(parents=True, exist_ok=True)

        # STRICT DEFAULT: Training starts strictly IDLE
        self.state = self.STATE_IDLE
        self.current_run_id: Optional[str] = None
        self.current_run_dir: Optional[Path] = None

        self.start_timestamp: Optional[float] = None
        self.paused_timestamp: Optional[float] = None
        self.total_paused_duration: float = 0.0

        self.current_step = 0
        self.total_steps = 0
        self.current_epoch = 0
        self.total_epochs = 0
        self.loss_history: List[Dict[str, Any]] = []
        self.active_config: Dict[str, Any] = {}
        self.listeners: List[Callable[[Dict[str, Any]], None]] = []

    def get_state(self) -> str:
        return self.state

    def get_telemetry(self) -> Dict[str, Any]:
        status = self.get_status()
        return {
            "status": self.state,
            "step": self.current_step,
            "total_steps": self.total_steps,
            "epoch": self.current_epoch,
            "total_epochs": self.total_epochs,
            "current_loss": self.loss_history[-1]["loss"] if self.loss_history else "N/A",
            "learning_rate": self.loss_history[-1]["learning_rate"] if self.loss_history else "N/A",
            "elapsed_seconds": status["elapsed_seconds"],
            "hardware": status["hardware"]
        }

    def pause(self):
        if self.state != self.STATE_RUNNING:
            raise RuntimeError(f"Cannot pause while in state {self.state}")
        return self.pause_training()

    def resume(self):
        if self.state != self.STATE_PAUSED:
            raise RuntimeError(f"Cannot resume while in state {self.state}")
        return self.resume_training()

    def request_stop(self):
        self.state = self.STATE_STOPPED
        return self.stop_training()

    def reset(self):
        self.state = self.STATE_IDLE
        self.current_step = 0
        self.current_epoch = 0
        self.total_steps = 0
        self.total_epochs = 0
        self.loss_history = []
        self.current_run_id = None
        self.current_run_dir = None
        self.start_timestamp = None
        self.paused_timestamp = None
        self.total_paused_duration = 0.0

    def get_status(self) -> Dict[str, Any]:
        elapsed = 0.0
        if self.start_timestamp and self.state == self.STATE_RUNNING:
            elapsed = time.time() - self.start_timestamp - self.total_paused_duration

        cpu_percent = psutil.cpu_percent(interval=None)
        mem = psutil.virtual_memory()
        gpu_available = torch.cuda.is_available()
        gpu_name = torch.cuda.get_device_name(0) if gpu_available else None

        return {
            "state": self.state,
            "run_id": self.current_run_id,
            "current_step": self.current_step,
            "total_steps": self.total_steps,
            "current_epoch": self.current_epoch,
            "total_epochs": self.total_epochs,
            "elapsed_seconds": round(elapsed, 1),
            "recent_loss": self.loss_history[-1]["loss"] if self.loss_history else None,
            "recent_lr": self.loss_history[-1]["learning_rate"] if self.loss_history else None,
            "loss_history_count": len(self.loss_history),
            "hardware": {
                "cpu_percent": cpu_percent,
                "ram_percent": mem.percent,
                "ram_used_gb": round(mem.used / (1024 ** 3), 2),
                "ram_total_gb": round(mem.total / (1024 ** 3), 2),
                "gpu_available": gpu_available,
                "gpu_name": gpu_name
            }
        }

    def start_training(self, training_config: Dict[str, Any], model_config: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """Manual Start Training. Fails if already running."""
        if self.state == self.STATE_RUNNING:
            return {"success": False, "error": "Training is already RUNNING", "status": self.get_status()}

        run_id = f"run_{datetime.now().strftime('%Y%m%d_%H%M%S')}"
        run_dir = self.experiments_dir / run_id
        run_dir.mkdir(parents=True, exist_ok=True)

        self.current_run_id = run_id
        self.current_run_dir = run_dir
        self.start_timestamp = time.time()
        self.paused_timestamp = None
        self.total_paused_duration = 0.0
        self.state = self.STATE_RUNNING
        self.active_config = training_config
        self.current_step = 0
        self.current_epoch = 1
        self.total_epochs = int(training_config.get("epochs", 3))
        self.total_steps = int(training_config.get("max_steps", 10000))
        self.loss_history = []

        # Save run snapshot
        meta = {
            "run_id": run_id,
            "started_at": datetime.now().isoformat() + "Z",
            "training_config": training_config,
            "model_config": model_config or {},
            "status": "INITIALIZED"
        }
        with open(run_dir / "run_config.json", "w", encoding="utf-8") as f:
            json.dump(meta, f, indent=2)

        self._log_event("START", f"Manual training initiated. Max steps: {self.total_steps}")
        return {"success": True, "message": f"Training session '{run_id}' started.", "status": self.get_status()}

    def pause_training(self) -> Dict[str, Any]:
        if self.state != self.STATE_RUNNING:
            return {"success": False, "error": f"Cannot pause while in state {self.state}", "status": self.get_status()}

        self.state = self.STATE_PAUSED
        self.paused_timestamp = time.time()
        self._log_event("PAUSE", f"Training paused at step {self.current_step}")
        return {"success": True, "message": "Training paused.", "status": self.get_status()}

    def resume_training(self) -> Dict[str, Any]:
        if self.state != self.STATE_PAUSED:
            return {"success": False, "error": f"Cannot resume while in state {self.state}", "status": self.get_status()}

        if self.paused_timestamp:
            self.total_paused_duration += time.time() - self.paused_timestamp
        self.paused_timestamp = None
        self.state = self.STATE_RUNNING
        self._log_event("RESUME", f"Training resumed from step {self.current_step}")
        return {"success": True, "message": "Training resumed.", "status": self.get_status()}

    def stop_training(self) -> Dict[str, Any]:
        if self.state not in (self.STATE_RUNNING, self.STATE_PAUSED):
            return {"success": False, "error": f"Cannot stop while in state {self.state}", "status": self.get_status()}

        self.state = self.STATE_STOPPED
        self._log_event("STOP", f"Training stopped at step {self.current_step}")

        # Update run snapshot
        if self.current_run_dir and (self.current_run_dir / "run_config.json").exists():
            try:
                with open(self.current_run_dir / "run_config.json", "r", encoding="utf-8") as f:
                    meta = json.load(f)
                meta["status"] = "STOPPED"
                meta["stopped_at"] = datetime.now().isoformat() + "Z"
                meta["final_step"] = self.current_step
                with open(self.current_run_dir / "run_config.json", "w", encoding="utf-8") as f:
                    json.dump(meta, f, indent=2)
            except Exception:
                pass

        return {"success": True, "message": "Training stopped.", "status": self.get_status()}

    def record_step_metric(self, step: int, loss: float, lr: float, epoch: Optional[int] = None):
        """Records a verified step metric from actual training."""
        self.current_step = step
        if epoch is not None:
            self.current_epoch = epoch

        entry = {
            "step": step,
            "epoch": self.current_epoch,
            "loss": round(float(loss), 4),
            "learning_rate": float(lr),
            "timestamp": time.time()
        }
        self.loss_history.append(entry)
        self._log_event("METRIC", f"Step {step}/{self.total_steps} | Loss: {loss:.4f} | LR: {lr:.6e}")

        # Broadcast to listeners
        status = self.get_status()
        for listener in self.listeners:
            try:
                listener(status)
            except Exception:
                pass

    def _log_event(self, event_type: str, message: str):
        if not self.current_run_dir:
            return
        log_file = self.current_run_dir / "training.log"
        ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        with open(log_file, "a", encoding="utf-8") as f:
            f.write(f"[{ts}] [{event_type}] {message}\n")

training_controller = TrainingController()
