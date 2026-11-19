package com.jarvis.desktop.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.jarvis.desktop.model.ClientSettings
import com.jarvis.desktop.ui.theme.JarvisColors

@Composable
fun SettingsDialog(
    isOpen: Boolean,
    onClose: () -> Unit,
    settings: ClientSettings,
    nightMode: Boolean,
    onSaveSettings: (ClientSettings) -> Unit
) {
    if (!isOpen) return

    val primaryColor = if (nightMode) JarvisColors.RedPrimary else JarvisColors.CyanPrimary
    val brightColor = if (nightMode) JarvisColors.RedBright else JarvisColors.CyanBright
    val dimColor = if (nightMode) JarvisColors.RedDim else JarvisColors.CyanDim

    var voiceEnabled by remember(settings) { mutableStateOf(settings.voiceEnabled) }
    var soundEffects by remember(settings) { mutableStateOf(settings.soundEffects) }
    var allowAppLaunching by remember(settings) { mutableStateOf(settings.allowAppLaunching) }
    var tacticalNightMode by remember(settings) { mutableStateOf(settings.tacticalNightMode) }

    Dialog(onDismissRequest = onClose) {
        Box(
            modifier = Modifier
                .width(460.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(JarvisColors.HeaderBg)
                .border(1.5.dp, primaryColor, RoundedCornerShape(12.dp))
                .padding(20.dp)
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                // Header
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "TACTICAL SETTINGS // MK-VII MATRIX",
                        color = brightColor,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace,
                        letterSpacing = 1.sp
                    )
                    IconButton(onClick = onClose, modifier = Modifier.size(28.dp)) {
                        Icon(
                            imageVector = Icons.Default.Close,
                            contentDescription = "Close",
                            tint = primaryColor,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }

                Spacer(Modifier.height(16.dp))

                // Toggle 1: Voice Output
                SettingToggleRow(
                    title = "NEURAL VOCAL SYNTHESIS (TTS)",
                    desc = "Audible responses via Windows SAPI Speech engine",
                    checked = voiceEnabled,
                    primaryColor = primaryColor,
                    onCheckedChange = { voiceEnabled = it }
                )

                Spacer(Modifier.height(12.dp))

                // Toggle 2: Tactical SFX
                SettingToggleRow(
                    title = "TACTICAL HUD CHIMES & SFX",
                    desc = "Audio cues on state transitions and directives",
                    checked = soundEffects,
                    primaryColor = primaryColor,
                    onCheckedChange = { soundEffects = it }
                )

                Spacer(Modifier.height(12.dp))

                // Toggle 3: Tactical Night Mode
                SettingToggleRow(
                    title = "LOW-OBSERVABILITY NIGHT MODE",
                    desc = "Switch holographic HUD palette to tactical crimson",
                    checked = tacticalNightMode,
                    primaryColor = primaryColor,
                    onCheckedChange = { tacticalNightMode = it }
                )

                Spacer(Modifier.height(12.dp))

                // Toggle 4: Allow Windows App Launching
                SettingToggleRow(
                    title = "WINDOWS PROCESS EXECUTION",
                    desc = "Allow JARVIS to spawn terminal, browser, and apps",
                    checked = allowAppLaunching,
                    primaryColor = primaryColor,
                    onCheckedChange = { allowAppLaunching = it }
                )

                Spacer(Modifier.height(20.dp))

                // Action Buttons
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.End
                ) {
                    Button(
                        onClick = onClose,
                        colors = ButtonDefaults.buttonColors(containerColor = Color.Transparent),
                        shape = RoundedCornerShape(6.dp)
                    ) {
                        Text("CANCEL", color = JarvisColors.TextMuted, fontSize = 11.sp, fontFamily = FontFamily.Monospace)
                    }
                    Spacer(Modifier.width(8.dp))
                    Button(
                        onClick = {
                            val updated = ClientSettings(
                                voiceEnabled = voiceEnabled,
                                soundEffects = soundEffects,
                                tacticalNightMode = tacticalNightMode,
                                allowAppLaunching = allowAppLaunching
                            )
                            onSaveSettings(updated)
                            onClose()
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = primaryColor.copy(alpha = 0.3f)),
                        shape = RoundedCornerShape(6.dp),
                        modifier = Modifier.border(1.dp, primaryColor, RoundedCornerShape(6.dp))
                    ) {
                        Text("APPLY DIRECTIVES", color = brightColor, fontSize = 11.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

@Composable
private fun SettingToggleRow(
    title: String,
    desc: String,
    checked: Boolean,
    primaryColor: Color,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(8.dp))
            .background(JarvisColors.CardBg)
            .clickable { onCheckedChange(!checked) }
            .padding(12.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                color = JarvisColors.TextBright,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Monospace
            )
            Spacer(Modifier.height(2.dp))
            Text(
                text = desc,
                color = JarvisColors.TextMuted,
                fontSize = 9.sp,
                fontFamily = FontFamily.Monospace
            )
        }
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
            colors = SwitchDefaults.colors(
                checkedThumbColor = primaryColor,
                checkedTrackColor = primaryColor.copy(alpha = 0.35f),
                uncheckedThumbColor = JarvisColors.TextMuted,
                uncheckedTrackColor = JarvisColors.PanelBg
            )
        )
    }
}
