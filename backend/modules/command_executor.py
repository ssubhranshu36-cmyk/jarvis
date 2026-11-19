import os
import subprocess
from datetime import datetime
from typing import Dict, Any, Optional
from backend.core.config import settings
from backend.core.logger import logger
from backend.core.errors import CommandExecutionError

class CommandExecutor:
    """
    Modular Command Execution Service for JARVIS.
    Launches and manages Windows applications safely.
    """
    def __init__(self):
        self.enabled = settings.ENABLE_SYSTEM_EXECUTION

    def execute_command(self, command: str, args: Optional[str] = None, dry_run: bool = False) -> Dict[str, Any]:
        if not self.enabled:
            raise CommandExecutionError("Command execution is disabled in system configuration.")

        if not command or not command.strip():
            raise CommandExecutionError("Command string cannot be empty.")

        cmd_lower = command.lower().strip()
        target_cmd = None
        app_name = command

        # Application resolution mapping
        if "terminal" in cmd_lower or "cmd" in cmd_lower or "prompt" in cmd_lower:
            target_cmd = "cmd.exe /c start cmd.exe"
            app_name = "Windows Command Terminal"
        elif "powershell" in cmd_lower:
            target_cmd = "powershell.exe -NoExit"
            app_name = "PowerShell Terminal"
        elif "calc" in cmd_lower:
            target_cmd = "calc.exe"
            app_name = "Calculator"
        elif "note" in cmd_lower or "text" in cmd_lower:
            target_cmd = "notepad.exe"
            app_name = "Notepad"
        elif "browser" in cmd_lower or "web" in cmd_lower or "edge" in cmd_lower or "chrome" in cmd_lower:
            url = args if (args and args.startswith("http")) else "https://www.google.com"
            target_cmd = f"start {url}"
            app_name = f"Web Browser ({url})"
        elif "explorer" in cmd_lower or "file" in cmd_lower:
            target_cmd = "explorer.exe"
            app_name = "File Explorer"
        elif "camera" in cmd_lower:
            target_cmd = "start microsoft.windows.camera:"
            app_name = "Camera Application"
        elif "setting" in cmd_lower:
            target_cmd = "start ms-settings:"
            app_name = "Windows Settings"
        elif "taskmgr" in cmd_lower or "task manager" in cmd_lower:
            target_cmd = "taskmgr.exe"
            app_name = "Task Manager"
        elif cmd_lower.startswith("http://") or cmd_lower.startswith("https://"):
            target_cmd = f"start {cmd_lower}"
            app_name = f"Browser URL ({cmd_lower})"
        else:
            # Fallback to direct execution
            target_cmd = command

        if dry_run:
            logger.info(f"Dry-run command validation passed: {target_cmd}")
            return {
                "success": True,
                "command": command,
                "target_process": target_cmd,
                "name": app_name,
                "message": f"Dry-run validated {app_name}",
                "dry_run": True,
                "timestamp": datetime.utcnow().isoformat() + "Z"
            }

        try:
            logger.info(f"Spawning local command process: {target_cmd}")
            creation_flags = 0
            if os.name == "nt":
                creation_flags = subprocess.CREATE_NO_WINDOW
            proc = subprocess.Popen(
                target_cmd,
                shell=True,
                stdin=subprocess.DEVNULL,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                creationflags=creation_flags
            )
            return {
                "success": True,
                "command": command,
                "target_process": target_cmd,
                "name": app_name,
                "message": f"Successfully initialized {app_name}",
                "timestamp": datetime.utcnow().isoformat() + "Z"
            }
        except Exception as e:
            logger.error(f"Failed to execute command '{command}': {e}")
            raise CommandExecutionError(f"Execution failed for {command}: {str(e)}")

command_executor = CommandExecutor()
