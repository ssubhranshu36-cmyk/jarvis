package com.jarvis.desktop.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.jarvis.desktop.model.HudState
import com.jarvis.desktop.model.SystemTelemetry
import com.jarvis.desktop.ui.theme.JarvisColors
import kotlinx.coroutines.delay
import java.text.SimpleDateFormat
import java.util.*

@Composable
fun TelemetryHeader(
    telemetry: SystemTelemetry,
    hudState: HudState,
    nightMode: Boolean,
    onlineDevicesCount: Int = 1,
    onOpenDevices: () -> Unit,
    onOpenSettings: () -> Unit,
    onOpenHistory: () -> Unit,
    onToggleNightMode: () -> Unit,
    modifier: Modifier = Modifier
) {
    val primaryColor = if (nightMode) JarvisColors.RedPrimary else JarvisColors.CyanPrimary
    val brightColor = if (nightMode) JarvisColors.RedBright else JarvisColors.CyanBright
    val dimColor = if (nightMode) JarvisColors.RedDim else JarvisColors.CyanDim

    var currentTime by remember { mutableStateOf("") }
    LaunchedEffect(Unit) {
        val sdf = SimpleDateFormat("HH:mm:ss", Locale.getDefault())
        while (true) {
            currentTime = sdf.format(Date())
            delay(1000)
        }
    }

    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 24.dp, vertical = 16.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.Top
    ) {
        // Left Column: Node identity & Clock & Peer sync status
        Column(
            modifier = Modifier
                .clip(RoundedCornerShape(8.dp))
                .background(JarvisColors.PanelBg)
                .border(1.dp, dimColor, RoundedCornerShape(8.dp))
                .padding(horizontal = 16.dp, vertical = 12.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier
                        .size(10.dp)
                        .clip(RoundedCornerShape(5.dp))
                        .background(if (telemetry.status == "ONLINE") JarvisColors.GreenOptimal else JarvisColors.Amber)
                )
                Spacer(Modifier.width(8.dp))
                Text(
                    text = "JARVIS MK-VII // DESKTOP CORE",
                    color = brightColor,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Monospace,
                    letterSpacing = 1.sp
                )
                Spacer(Modifier.width(10.dp))
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(4.dp))
                        .background(primaryColor.copy(alpha = 0.2f))
                        .border(1.dp, primaryColor.copy(alpha = 0.5f), RoundedCornerShape(4.dp))
                        .clickable { onOpenDevices() }
                        .padding(horizontal = 6.dp, vertical = 1.dp)
                ) {
                    Text(
                        text = "NODES: $onlineDevicesCount SYNCED",
                        color = brightColor,
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace
                    )
                }
            }
            Spacer(Modifier.height(4.dp))
            Text(
                text = "HOST: ${telemetry.os.hostname.uppercase()} | SYS: ${telemetry.os.system.uppercase()} ${telemetry.os.release}",
                color = JarvisColors.TextMuted,
                fontSize = 11.sp,
                fontFamily = FontFamily.Monospace
            )
            Spacer(Modifier.height(2.dp))
            Text(
                text = "LOCAL CHRONO: $currentTime UTC+05:30",
                color = primaryColor,
                fontSize = 11.sp,
                fontWeight = FontWeight.SemiBold,
                fontFamily = FontFamily.Monospace
            )
        }

        // Center HUD State Banner
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier
                .clip(RoundedCornerShape(12.dp))
                .background(JarvisColors.HeaderBg.copy(alpha = 0.85f))
                .border(1.5.dp, primaryColor.copy(alpha = 0.5f), RoundedCornerShape(12.dp))
                .padding(horizontal = 28.dp, vertical = 10.dp)
        ) {
            Text(
                text = hudState.label,
                color = brightColor,
                fontSize = 13.sp,
                fontWeight = FontWeight.ExtraBold,
                fontFamily = FontFamily.Monospace,
                letterSpacing = 2.sp
            )
            Spacer(Modifier.height(3.dp))
            Text(
                text = "CROSS-DEVICE MATRIX // REAL-TIME ACTIVE",
                color = primaryColor.copy(alpha = 0.7f),
                fontSize = 9.sp,
                fontFamily = FontFamily.Monospace,
                letterSpacing = 1.sp
            )
        }

        // Right Column: Live Telemetry Gauges & Node Controls
        Row(verticalAlignment = Alignment.CenterVertically) {
            // CPU Pill
            TelemetryMetricPill(
                label = "CPU",
                value = "${telemetry.cpu.percent.toInt()}%",
                subtext = "${telemetry.cpu.cores} CORES",
                color = primaryColor,
                brightColor = brightColor
            )
            Spacer(Modifier.width(8.dp))

            // RAM Pill
            TelemetryMetricPill(
                label = "RAM",
                value = "${telemetry.memory.percent.toInt()}%",
                subtext = "${telemetry.memory.usedGb} / ${telemetry.memory.totalGb} GB",
                color = primaryColor,
                brightColor = brightColor
            )
            Spacer(Modifier.width(8.dp))

            // BATTERY Pill
            TelemetryMetricPill(
                label = "PWR",
                value = "${telemetry.battery.percent}%",
                subtext = if (telemetry.battery.charging) "CHARGING" else "BATTERY",
                color = if (telemetry.battery.percent < 20) JarvisColors.Amber else primaryColor,
                brightColor = brightColor
            )
            Spacer(Modifier.width(12.dp))

            // Action Icons (Devices, History, Night Mode, Settings)
            HeaderIconButton(
                icon = Icons.Default.Devices,
                tooltip = "Cross-Device Node Matrix",
                color = primaryColor,
                onClick = onOpenDevices
            )
            Spacer(Modifier.width(6.dp))
            HeaderIconButton(
                icon = Icons.Default.History,
                tooltip = "History & Memory",
                color = primaryColor,
                onClick = onOpenHistory
            )
            Spacer(Modifier.width(6.dp))
            HeaderIconButton(
                icon = Icons.Default.Shield,
                tooltip = "Toggle Night / Tactical Mode",
                color = if (nightMode) JarvisColors.RedPrimary else primaryColor,
                onClick = onToggleNightMode
            )
            Spacer(Modifier.width(6.dp))
            HeaderIconButton(
                icon = Icons.Default.Settings,
                tooltip = "Settings & Matrix Config",
                color = primaryColor,
                onClick = onOpenSettings
            )
        }
    }
}

@Composable
private fun TelemetryMetricPill(
    label: String,
    value: String,
    subtext: String,
    color: Color,
    brightColor: Color
) {
    Column(
        modifier = Modifier
            .clip(RoundedCornerShape(8.dp))
            .background(JarvisColors.PanelBg)
            .border(1.dp, color.copy(alpha = 0.35f), RoundedCornerShape(8.dp))
            .padding(horizontal = 12.dp, vertical = 6.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                text = label,
                color = color.copy(alpha = 0.7f),
                fontSize = 10.sp,
                fontFamily = FontFamily.Monospace,
                fontWeight = FontWeight.Bold
            )
            Spacer(Modifier.width(6.dp))
            Text(
                text = value,
                color = brightColor,
                fontSize = 13.sp,
                fontFamily = FontFamily.Monospace,
                fontWeight = FontWeight.ExtraBold
            )
        }
        Text(
            text = subtext,
            color = JarvisColors.TextMuted,
            fontSize = 9.sp,
            fontFamily = FontFamily.Monospace
        )
    }
}

@Composable
private fun HeaderIconButton(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    tooltip: String,
    color: Color,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .size(38.dp)
            .clip(RoundedCornerShape(8.dp))
            .background(JarvisColors.PanelBg)
            .border(1.dp, color.copy(alpha = 0.4f), RoundedCornerShape(8.dp))
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = icon,
            contentDescription = tooltip,
            tint = color,
            modifier = Modifier.size(18.dp)
        )
    }
}
