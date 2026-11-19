package com.jarvis.desktop

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.key.*
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.*
import com.jarvis.desktop.api.JarvisApiClient
import com.jarvis.desktop.model.*
import com.jarvis.desktop.ui.components.*
import com.jarvis.desktop.ui.theme.JarvisColors
import com.jarvis.desktop.voice.VoiceManager
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

fun main() = application {
    val windowState = rememberWindowState(
        placement = WindowPlacement.Maximized,
        width = 1280.dp,
        height = 800.dp
    )

    val coroutineScope = rememberCoroutineScope()
    val apiClient = remember { JarvisApiClient() }
    val voiceManager = remember { VoiceManager() }

    // State
    var telemetry by remember { mutableStateOf(SystemTelemetry()) }
    var hudState by remember { mutableStateOf(HudState.IDLE) }
    var nightMode by remember { mutableStateOf(false) }
    var latestReply by remember { mutableStateOf("JARVIS MK-VII Core initialized. Subsystems online and operational, sir.") }
    var latestIntent by remember { mutableStateOf("SYSTEM_INIT") }
    var historyList by remember { mutableStateOf<List<ChatMessage>>(emptyList()) }
    var memoryList by remember { mutableStateOf<List<MemoryEntry>>(emptyList()) }
    var deviceList by remember { mutableStateOf<List<DeviceNode>>(emptyList()) }
    var settings by remember { mutableStateOf(ClientSettings()) }
    var isHistoryOpen by remember { mutableStateOf(false) }
    var isSettingsOpen by remember { mutableStateOf(false) }
    var isDevicesOpen by remember { mutableStateOf(false) }

    // Periodic Background Telemetry & Sync Poller
    LaunchedEffect(Unit) {
        // Register this desktop node with the backend hub
        apiClient.registerSelf()

        // Initial settings fetch
        apiClient.fetchSettings().onSuccess { s ->
            settings = s
            nightMode = s.tacticalNightMode
            voiceManager.setMuted(!s.voiceEnabled)
        }

        while (true) {
            // Heartbeat & Telemetry
            apiClient.checkStatus().onSuccess { telem ->
                telemetry = telem
            }

            // Sync with peer nodes (Android & other clients)
            apiClient.syncData().onSuccess { newCount ->
                if (newCount > 0) {
                    apiClient.fetchHistory().onSuccess { historyList = it }
                    apiClient.fetchMemory().onSuccess { memoryList = it }
                }
            }

            // Refresh registered devices
            apiClient.fetchDevices().onSuccess { devList ->
                deviceList = devList
            }

            delay(2500)
        }
    }

    // Refresh history, memory, and devices
    fun refreshAll() {
        coroutineScope.launch {
            apiClient.fetchHistory().onSuccess { historyList = it }
            apiClient.fetchMemory().onSuccess { memoryList = it }
            apiClient.fetchDevices().onSuccess { deviceList = it }
        }
    }

    // Directive Processing Function
    fun processDirective(directive: String) {
        if (directive.isBlank()) return
        hudState = HudState.PROCESSING

        coroutineScope.launch {
            apiClient.sendChat(directive, conversationId = "primary_session", speak = false).fold(
                onSuccess = { (reply, intent) ->
                    latestReply = reply
                    latestIntent = intent
                    hudState = HudState.SPEAKING

                    if (intent == "hud_control") {
                        if (directive.contains("night", ignoreCase = true) || directive.contains("dark", ignoreCase = true)) {
                            nightMode = true
                        } else if (directive.contains("normal", ignoreCase = true) || directive.contains("day", ignoreCase = true)) {
                            nightMode = false
                        }
                    }

                    if (settings.voiceEnabled) {
                        voiceManager.speak(reply)
                    }

                    hudState = HudState.SUCCESS
                    refreshAll()
                    delay(1500)
                    hudState = HudState.IDLE
                },
                onFailure = { err ->
                    latestReply = "Subsystem communication error: ${err.message}"
                    latestIntent = "ERROR"
                    hudState = HudState.IDLE
                }
            )
        }
    }

    // App Launching Function
    fun launchApplication(appName: String) {
        hudState = HudState.EXECUTING
        coroutineScope.launch {
            apiClient.executeCommand(appName).fold(
                onSuccess = { (success, message) ->
                    latestReply = message
                    latestIntent = "LAUNCH_${appName.uppercase()}"
                    hudState = if (success) HudState.SUCCESS else HudState.IDLE
                    if (settings.voiceEnabled && success) {
                        voiceManager.speak("Spawning ${appName.lowercase()} process, sir.")
                    }
                    delay(1200)
                    hudState = HudState.IDLE
                },
                onFailure = { err ->
                    latestReply = "Launch command failed: ${err.message}"
                    latestIntent = "ERROR"
                    hudState = HudState.IDLE
                }
            )
        }
    }

    // Arc Reactor / Core tap toggle
    fun toggleVoiceInput() {
        if (hudState == HudState.LISTENING) {
            hudState = HudState.IDLE
            latestReply = "Vocal matrix standby."
        } else {
            hudState = HudState.LISTENING
            latestReply = "Listening for tactical directive, sir..."
            latestIntent = "VOCAL_INPUT"
        }
    }

    Window(
        onCloseRequest = ::exitApplication,
        title = "JARVIS MK-VII Holographic HUD Interface",
        state = windowState,
        onKeyEvent = { keyEvent ->
            if (keyEvent.type == KeyEventType.KeyDown) {
                when (keyEvent.key) {
                    Key.Escape -> {
                        if (isHistoryOpen) isHistoryOpen = false
                        else if (isSettingsOpen) isSettingsOpen = false
                        else if (isDevicesOpen) isDevicesOpen = false
                        else if (hudState == HudState.LISTENING) hudState = HudState.IDLE
                        true
                    }
                    Key.F11 -> {
                        windowState.placement = if (windowState.placement == WindowPlacement.Fullscreen) {
                            WindowPlacement.Maximized
                        } else {
                            WindowPlacement.Fullscreen
                        }
                        true
                    }
                    else -> false
                }
            } else false
        }
    ) {
        MaterialTheme(
            colorScheme = darkColorScheme(
                background = JarvisColors.DarkVoid,
                surface = JarvisColors.PanelBg,
                primary = if (nightMode) JarvisColors.RedPrimary else JarvisColors.CyanPrimary
            )
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(JarvisColors.DarkVoid)
            ) {
                // Layer 1: Procedural Holographic Canvas
                HolographicHudCanvas(
                    hudState = hudState,
                    nightMode = nightMode,
                    onCoreClick = { toggleVoiceInput() },
                    modifier = Modifier.fillMaxSize()
                )

                // Layer 2: Main Telemetry HUD Header
                TelemetryHeader(
                    telemetry = telemetry,
                    hudState = hudState,
                    nightMode = nightMode,
                    onlineDevicesCount = deviceList.size.coerceAtLeast(1),
                    onOpenDevices = {
                        refreshAll()
                        isDevicesOpen = true
                    },
                    onOpenSettings = { isSettingsOpen = true },
                    onOpenHistory = {
                        refreshAll()
                        isHistoryOpen = true
                    },
                    onToggleNightMode = {
                        nightMode = !nightMode
                    },
                    modifier = Modifier.align(Alignment.TopCenter)
                )

                // Layer 3: Command & Directive Panel (Docked at bottom)
                CommandPanel(
                    hudState = hudState,
                    nightMode = nightMode,
                    latestReply = latestReply,
                    latestIntent = latestIntent,
                    onSendCommand = { processDirective(it) },
                    onLaunchApp = { launchApplication(it) },
                    onToggleMic = { toggleVoiceInput() },
                    modifier = Modifier.align(Alignment.BottomCenter)
                )

                // Layer 4: Shared History & Cross-Device Memory Drawer
                HistoryAndMemoryDrawer(
                    isOpen = isHistoryOpen,
                    onClose = { isHistoryOpen = false },
                    historyList = historyList,
                    memoryList = memoryList,
                    nightMode = nightMode,
                    onAddMemory = { k, v ->
                        coroutineScope.launch {
                            apiClient.saveMemory(k, v)
                            refreshAll()
                        }
                    },
                    onClearMemory = {
                        coroutineScope.launch {
                            apiClient.clearMemory()
                            refreshAll()
                        }
                    },
                    modifier = Modifier.align(Alignment.CenterEnd)
                )

                // Layer 5: Device Management Dialog
                DeviceManagementDialog(
                    isOpen = isDevicesOpen,
                    onClose = { isDevicesOpen = false },
                    devices = deviceList,
                    nightMode = nightMode,
                    onRegisterDevice = { devId, devName, platform ->
                        coroutineScope.launch {
                            apiClient.registerSelf()
                            refreshAll()
                        }
                    },
                    onPingDevice = { devId ->
                        coroutineScope.launch {
                            apiClient.pingDevice(devId)
                            refreshAll()
                        }
                    },
                    onRevokeDevice = { devId ->
                        coroutineScope.launch {
                            apiClient.revokeDevice(devId)
                            refreshAll()
                        }
                    },
                    onForceSync = {
                        coroutineScope.launch {
                            apiClient.syncData()
                            refreshAll()
                        }
                    }
                )

                // Layer 6: Settings Dialog
                SettingsDialog(
                    isOpen = isSettingsOpen,
                    onClose = { isSettingsOpen = false },
                    settings = settings,
                    nightMode = nightMode,
                    onSaveSettings = { updated ->
                        settings = updated
                        nightMode = updated.tacticalNightMode
                        voiceManager.setMuted(!updated.voiceEnabled)
                        coroutineScope.launch {
                            apiClient.updateSettings(updated)
                        }
                    }
                )
            }
        }
    }
}
