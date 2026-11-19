package com.jarvis.desktop.model

data class CpuInfo(
    val percent: Double = 0.0,
    val cores: Int = 8,
    val freqMhz: Double = 0.0
)

data class MemoryInfo(
    val totalGb: Double = 16.0,
    val usedGb: Double = 8.0,
    val freeGb: Double = 8.0,
    val percent: Double = 50.0
)

data class BatteryInfo(
    val percent: Int = 100,
    val charging: Boolean = true
)

data class OsInfo(
    val system: String = "Windows",
    val release: String = "11",
    val hostname: String = "LOCAL_NODE"
)

data class SystemTelemetry(
    val status: String = "ONLINE",
    val cpu: CpuInfo = CpuInfo(),
    val memory: MemoryInfo = MemoryInfo(),
    val battery: BatteryInfo = BatteryInfo(),
    val os: OsInfo = OsInfo(),
    val timestamp: String = ""
)

data class ChatMessage(
    val id: Long = System.currentTimeMillis(),
    val sender: String = "USER", // "USER" | "JARVIS"
    val text: String,
    val timestamp: String = "",
    val intent: String = "general",
    val isSuccess: Boolean = true
)

data class MemoryEntry(
    val key: String,
    val value: String,
    val updatedAt: String = "",
    val sourceClient: String = "desktop"
)

data class ClientSettings(
    val voiceEnabled: Boolean = true,
    val soundEffects: Boolean = true,
    val tacticalNightMode: Boolean = false,
    val allowAppLaunching: Boolean = true,
    val speechRate: Int = 175
)

enum class HudState(val label: String) {
    IDLE("STANDBY // READY"),
    LISTENING("VOCAL MATRIX // LISTENING"),
    PROCESSING("CORE COGNITION // COMPUTING"),
    SPEAKING("VOCAL SYNTHESIS // ACTIVE"),
    EXECUTING("TACTICAL SUBSYSTEM // EXECUTING"),
    SUCCESS("DIRECTIVE COMPLETE // OPTIMAL")
}
