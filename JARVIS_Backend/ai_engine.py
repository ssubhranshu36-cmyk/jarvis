import re
from typing import Dict, Any, Tuple
from system_service import get_system_telemetry, launch_application
from database import set_memory, get_all_memories, clear_all_memories

SYSTEM_PROMPT = """You are JARVIS MK-VII, a sophisticated tactical artificial intelligence assistant.
Respond with calm, concise, analytical, and highly courteous phrasing."""

def process_user_intent(message: str, client: str = "desktop") -> Tuple[str, str, Dict[str, Any]]:
    """
    Analyzes user message and returns (reply, intent, action_metadata).
    """
    clean_msg = message.strip()
    msg_lower = clean_msg.lower()

    # 1. Greetings & Wake Words
    if msg_lower in ("jarvis", "hey jarvis", "hello", "hi", "online", "wake up"):
        return (
            "At your service, sir. All core matrices are operational and standing by.",
            "greeting",
            {"state": "READY"}
        )

    # 2. System Diagnostics / Telemetry Queries
    if any(k in msg_lower for k in ("status", "diagnostics", "telemetry", "system", "cpu", "ram", "battery", "specs", "health")):
        telem = get_system_telemetry()
        cpu_p = telem["cpu"]["percent"]
        ram_p = telem["memory"]["percent"]
        bat_p = telem["battery"]["percent"]
        charging = "charging" if telem["battery"]["charging"] else "on battery"
        
        reply = (
            f"Diagnostics operational: CPU load at {cpu_p}%, memory utilization at {ram_p}%, "
            f"and power cell is at {bat_p}% ({charging}). All primary subsystems functioning within standard parameters."
        )
        return (reply, "system_telemetry", {"telemetry": telem})

    # 3. Application Launching Commands
    launch_match = re.search(r"(?:open|launch|start|run)\s+(?:the\s+)?([a-zA-Z0-9_\-\.\s]+)", msg_lower)
    if launch_match:
        target_raw = launch_match.group(1).strip()
        launch_res = launch_application(target_raw)
        if launch_res["success"]:
            reply = f"Initiating launch protocol for {target_raw}. Process spawned."
            return (reply, "launch_app", {"app": target_raw, "status": "success"})
        else:
            reply = f"Unable to initialize {target_raw}: {launch_res.get('message', 'unknown error')}"
            return (reply, "launch_app", {"app": target_raw, "status": "error"})

    # 4. HUD / Tactical Controls
    if "night mode" in msg_lower or "stealth mode" in msg_lower or "dark mode" in msg_lower:
        return (
            "Engaging low-observability tactical night mode. HUD palette adjusted.",
            "hud_control",
            {"mode": "night", "hud_color": "crimson"}
        )
    if "normal mode" in msg_lower or "day mode" in msg_lower or "standard mode" in msg_lower:
        return (
            "Restoring standard high-visibility holographic HUD configuration.",
            "hud_control",
            {"mode": "standard", "hud_color": "cyan"}
        )
    if "scanner" in msg_lower or "radar" in msg_lower or "sweep" in msg_lower:
        return (
            "Tactical radar sweeps cycled. Spatial sensors active.",
            "hud_control",
            {"action": "toggle_scanner"}
        )

    # 5. Shared Memory (Cross-device Android + Desktop)
    remember_match = re.search(r"(?:remember|save\s+memory|store)\s+(?:that\s+)?([a-zA-Z0-9_\s]+)\s+(?:is|=|as)\s+(.+)", msg_lower)
    if remember_match:
        key = remember_match.group(1).strip()
        val = remember_match.group(2).strip()
        set_memory(key, val, client=client)
        return (
            f"Directive acknowledged. Recorded '{key}' into persistent cross-client memory matrix.",
            "memory_store",
            {"key": key, "value": val}
        )
    
    if "what do you remember" in msg_lower or "show memory" in msg_lower or "recall" in msg_lower:
        memories = get_all_memories()
        if not memories:
            return ("Memory banks currently empty. No custom directives stored.", "memory_recall", {"memories": {}})
        items_desc = ", ".join([f"{k}: {v['value']}" for k, v in list(memories.items())[:5]])
        return (f"Retrieved active memory records: {items_desc}.", "memory_recall", {"memories": memories})

    if "clear memory" in msg_lower or "forget everything" in msg_lower:
        clear_all_memories()
        return ("Memory banks purged. All cross-client records reset.", "memory_clear", {})

    # 6. General Intelligent Responses
    if "who are you" in msg_lower or "your name" in msg_lower:
        return (
            "I am JARVIS MK-VII, your Just A Rather Very Intelligent System. Operating across your Windows desktop and mobile tactical nodes.",
            "identity",
            {"version": "MK-VII"}
        )

    if "time" in msg_lower or "date" in msg_lower:
        from datetime import datetime
        now_str = datetime.now().strftime("%A, %B %d, %Y at %I:%M %p")
        return (f"The current local chronometer reads {now_str}.", "time", {"time": now_str})

    # Default Tactical AI Response
    return (
        f"Processing directive: '{clean_msg}'. Telemetry and subsystems remain optimal, sir.",
        "general",
        {"query": clean_msg}
    )
