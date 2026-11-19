import os
import sys
import platform
import subprocess
import threading
import psutil
from datetime import datetime
from typing import Dict, Any, Optional

def get_system_telemetry() -> Dict[str, Any]:
    # CPU
    cpu_percent = psutil.cpu_percent(interval=None)
    cpu_count = psutil.cpu_count(logical=True)
    cpu_freq = psutil.cpu_freq()
    freq_mhz = round(cpu_freq.current, 1) if cpu_freq else 0.0

    # Memory
    mem = psutil.virtual_memory()
    mem_total_gb = round(mem.total / (1024 ** 3), 2)
    mem_used_gb = round(mem.used / (1024 ** 3), 2)
    mem_free_gb = round(mem.available / (1024 ** 3), 2)

    # Battery
    battery = psutil.sensors_battery()
    battery_percent = int(battery.percent) if battery else 100
    is_charging = battery.power_plugged if battery else True

    # Disk
    disk = psutil.disk_usage("C:\\")
    disk_total_gb = round(disk.total / (1024 ** 3), 1)
    disk_used_gb = round(disk.used / (1024 ** 3), 1)
    disk_percent = disk.percent

    # OS / Host
    os_info = {
        "system": platform.system(),
        "release": platform.release(),
        "version": platform.version(),
        "machine": platform.machine(),
        "hostname": platform.node()
    }

    return {
        "status": "ONLINE",
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "cpu": {
            "percent": cpu_percent,
            "cores": cpu_count,
            "frequency_mhz": freq_mhz
        },
        "memory": {
            "total_gb": mem_total_gb,
            "used_gb": mem_used_gb,
            "free_gb": mem_free_gb,
            "percent": mem.percent
        },
        "battery": {
            "percent": battery_percent,
            "charging": is_charging
        },
        "disk": {
            "total_gb": disk_total_gb,
            "used_gb": disk_used_gb,
            "percent": disk_percent
        },
        "os": os_info
    }

def launch_application(app_name: str, args: Optional[str] = None) -> Dict[str, Any]:
    """
    Launch Windows applications safely.
    """
    app_lower = app_name.lower().strip()
    target_cmd = None

    if "note" in app_lower or "text" in app_lower:
        target_cmd = "notepad.exe"
    elif "calc" in app_lower:
        target_cmd = "calc.exe"
    elif "terminal" in app_lower or "cmd" in app_lower or "prompt" in app_lower:
        target_cmd = "cmd.exe /c start cmd.exe"
    elif "powershell" in app_lower:
        target_cmd = "powershell.exe -NoExit"
    elif "browser" in app_lower or "chrome" in app_lower or "edge" in app_lower or "web" in app_lower:
        url = args if args and args.startswith("http") else "https://www.google.com"
        target_cmd = f"start {url}"
    elif "file" in app_lower or "explorer" in app_lower:
        target_cmd = "explorer.exe"
    elif "camera" in app_lower:
        target_cmd = "start microsoft.windows.camera:"
    elif "setting" in app_lower:
        target_cmd = "start ms-settings:"
    elif "task" in app_lower or "manager" in app_lower:
        target_cmd = "taskmgr.exe"
    elif "lock" in app_lower:
        target_cmd = "rundll32.exe user32.dll,LockWorkStation"
    elif app_lower.startswith("http://") or app_lower.startswith("https://"):
        target_cmd = f"start {app_lower}"
    else:
        # Fallback to direct execution if recognized as executable
        target_cmd = app_name

    try:
        subprocess.Popen(target_cmd, shell=True)
        return {
            "success": True,
            "command": target_cmd,
            "message": f"Successfully launched {app_name}"
        }
    except Exception as e:
        return {
            "success": False,
            "command": target_cmd,
            "message": f"Execution error: {str(e)}"
        }

def speak_text_async(text: str):
    """
    Uses Windows native Speech Synthesizer (SAPI) asynchronously.
    """
    def _speak():
        try:
            # Escape single quotes for PowerShell
            sanitized = text.replace("'", "''").replace('"', '\"')
            ps_cmd = f"Add-Type -AssemblyName System.Speech; $synth = New-Object System.Speech.Synthesis.SpeechSynthesizer; $synth.Rate = 1; $synth.Speak('{sanitized}')"
            subprocess.run(["powershell", "-NoProfile", "-Command", ps_cmd], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        except Exception as e:
            print(f"Speech error: {e}")

    thread = threading.Thread(target=_speak, daemon=True)
    thread.start()
