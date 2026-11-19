import platform
import time
import psutil
from datetime import datetime
from typing import Dict, Any
from backend.core.logger import logger

class SystemMonitor:
    """
    Modular Local System Monitor for JARVIS.
    Tracks CPU, memory, power cell, disk storage, and host metrics.
    """
    def __init__(self):
        self._boot_time = psutil.boot_time()

    def get_telemetry_snapshot(self) -> Dict[str, Any]:
        try:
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

            # Host Information
            uptime_seconds = int(time.time() - self._boot_time)

            return {
                "status": "ONLINE",
                "timestamp": datetime.utcnow().isoformat() + "Z",
                "uptime_seconds": uptime_seconds,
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
                "os": {
                    "system": platform.system(),
                    "release": platform.release(),
                    "version": platform.version(),
                    "machine": platform.machine(),
                    "hostname": platform.node()
                }
            }
        except Exception as e:
            logger.error(f"Error gathering telemetry: {e}")
            return {
                "status": "DEGRADED",
                "error": str(e),
                "timestamp": datetime.utcnow().isoformat() + "Z"
            }

system_monitor = SystemMonitor()
