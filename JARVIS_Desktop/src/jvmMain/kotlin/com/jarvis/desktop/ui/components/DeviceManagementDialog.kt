package com.jarvis.desktop.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.jarvis.desktop.ui.theme.JarvisColors

data class DeviceNode(
    val deviceId: String,
    val deviceName: String,
    val platform: String,
    val ipAddress: String,
    val lastSeen: String,
    val isActive: Boolean,
    val capabilities: String
)

@Composable
fun DeviceManagementDialog(
    isOpen: Boolean,
    onClose: () -> Unit,
    devices: List<DeviceNode>,
    nightMode: Boolean,
    onRegisterDevice: (String, String, String) -> Unit,
    onPingDevice: (String) -> Unit,
    onRevokeDevice: (String) -> Unit,
    onForceSync: () -> Unit
) {
    if (!isOpen) return

    val primaryColor = if (nightMode) JarvisColors.RedPrimary else JarvisColors.CyanPrimary
    val brightColor = if (nightMode) JarvisColors.RedBright else JarvisColors.CyanBright
    val dimColor = if (nightMode) JarvisColors.RedDim else JarvisColors.CyanDim

    var newDevName by remember { mutableStateOf("") }
    var newDevId by remember { mutableStateOf("") }
    var newPlatform by remember { mutableStateOf("android") }

    Dialog(onDismissRequest = onClose) {
        Box(
            modifier = Modifier
                .width(620.dp)
                .height(560.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(JarvisColors.HeaderBg)
                .border(1.5.dp, primaryColor, RoundedCornerShape(12.dp))
                .padding(20.dp)
        ) {
            Column(modifier = Modifier.fillMaxSize()) {
                // Header
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Default.Devices,
                            contentDescription = "Devices",
                            tint = primaryColor,
                            modifier = Modifier.size(20.dp)
                        )
                        Spacer(Modifier.width(10.dp))
                        Text(
                            text = "CROSS-DEVICE MATRIX // ACTIVE NODES",
                            color = brightColor,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace,
                            letterSpacing = 1.sp
                        )
                    }
                    IconButton(onClick = onClose, modifier = Modifier.size(28.dp)) {
                        Icon(
                            imageVector = Icons.Default.Close,
                            contentDescription = "Close",
                            tint = primaryColor,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }

                Spacer(Modifier.height(14.dp))

                // Sync Bar
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(8.dp))
                        .background(JarvisColors.CardBg)
                        .padding(horizontal = 14.dp, vertical = 8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "REGISTERED NODES: ${devices.size} ONLINE",
                        color = primaryColor,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace
                    )
                    Button(
                        onClick = onForceSync,
                        colors = ButtonDefaults.buttonColors(containerColor = primaryColor.copy(alpha = 0.25f)),
                        shape = RoundedCornerShape(4.dp),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                        modifier = Modifier.border(1.dp, primaryColor, RoundedCornerShape(4.dp))
                    ) {
                        Icon(Icons.Default.Sync, contentDescription = "Sync", tint = brightColor, modifier = Modifier.size(14.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("SYNC ALL NODES", color = brightColor, fontSize = 10.sp, fontFamily = FontFamily.Monospace)
                    }
                }

                Spacer(Modifier.height(12.dp))

                // Device List
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(8.dp))
                        .background(JarvisColors.PanelBg)
                        .border(1.dp, dimColor.copy(alpha = 0.3f), RoundedCornerShape(8.dp))
                        .padding(8.dp)
                ) {
                    if (devices.isEmpty()) {
                        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                            Text(
                                text = "No peer devices registered. Register an Android or Windows node below.",
                                color = JarvisColors.TextMuted,
                                fontSize = 11.sp,
                                fontFamily = FontFamily.Monospace
                            )
                        }
                    } else {
                        LazyColumn(
                            modifier = Modifier.fillMaxSize(),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            items(devices) { node ->
                                DeviceNodeCard(node, primaryColor, brightColor, onPingDevice, onRevokeDevice)
                            }
                        }
                    }
                }

                Spacer(Modifier.height(14.dp))

                // Register New Node Form
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(8.dp))
                        .background(JarvisColors.CardBg)
                        .border(1.dp, dimColor.copy(alpha = 0.35f), RoundedCornerShape(8.dp))
                        .padding(10.dp)
                ) {
                    Text(
                        text = "+ PAIR NEW TACTICAL NODE",
                        color = primaryColor,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace
                    )
                    Spacer(Modifier.height(6.dp))
                    Row(modifier = Modifier.fillMaxWidth()) {
                        BasicTextField(
                            value = newDevName,
                            onValueChange = { newDevName = it },
                            textStyle = TextStyle(color = brightColor, fontSize = 11.sp, fontFamily = FontFamily.Monospace),
                            cursorBrush = SolidColor(brightColor),
                            decorationBox = { inner ->
                                if (newDevName.isEmpty()) Text("Node Name (e.g. Phone HUD)", color = JarvisColors.TextMuted, fontSize = 11.sp)
                                inner()
                            },
                            modifier = Modifier
                                .weight(1.5f)
                                .background(JarvisColors.PanelBg)
                                .padding(6.dp)
                        )
                        Spacer(Modifier.width(6.dp))
                        BasicTextField(
                            value = newDevId,
                            onValueChange = { newDevId = it },
                            textStyle = TextStyle(color = brightColor, fontSize = 11.sp, fontFamily = FontFamily.Monospace),
                            cursorBrush = SolidColor(brightColor),
                            decorationBox = { inner ->
                                if (newDevId.isEmpty()) Text("Device ID", color = JarvisColors.TextMuted, fontSize = 11.sp)
                                inner()
                            },
                            modifier = Modifier
                                .weight(1f)
                                .background(JarvisColors.PanelBg)
                                .padding(6.dp)
                        )
                        Spacer(Modifier.width(6.dp))
                        Button(
                            onClick = {
                                if (newDevName.isNotBlank() && newDevId.isNotBlank()) {
                                    onRegisterDevice(newDevId.trim(), newDevName.trim(), newPlatform)
                                    newDevName = ""
                                    newDevId = ""
                                }
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = primaryColor.copy(alpha = 0.3f)),
                            shape = RoundedCornerShape(4.dp),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                            modifier = Modifier.border(1.dp, primaryColor, RoundedCornerShape(4.dp))
                        ) {
                            Text("PAIR NODE", color = brightColor, fontSize = 10.sp, fontFamily = FontFamily.Monospace)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun DeviceNodeCard(
    node: DeviceNode,
    primaryColor: Color,
    brightColor: Color,
    onPing: (String) -> Unit,
    onRevoke: (String) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(6.dp))
            .background(JarvisColors.CardBg)
            .border(1.dp, primaryColor.copy(alpha = 0.25f), RoundedCornerShape(6.dp))
            .padding(10.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(
                imageVector = if (node.platform == "android") Icons.Default.PhoneAndroid else Icons.Default.Laptop,
                contentDescription = node.platform,
                tint = primaryColor,
                modifier = Modifier.size(24.dp)
            )
            Spacer(Modifier.width(10.dp))
            Column {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        modifier = Modifier
                            .size(8.dp)
                            .clip(RoundedCornerShape(4.dp))
                            .background(if (node.isActive) JarvisColors.GreenOptimal else JarvisColors.TextMuted)
                    )
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = node.deviceName,
                        color = brightColor,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace
                    )
                }
                Spacer(Modifier.height(2.dp))
                Text(
                    text = "ID: ${node.deviceId} | IP: ${node.ipAddress} | SEEN: ${node.lastSeen.take(19)}",
                    color = JarvisColors.TextMuted,
                    fontSize = 9.sp,
                    fontFamily = FontFamily.Monospace
                )
            }
        }

        Row(verticalAlignment = Alignment.CenterVertically) {
            Button(
                onClick = { onPing(node.deviceId) },
                colors = ButtonDefaults.buttonColors(containerColor = primaryColor.copy(alpha = 0.2f)),
                shape = RoundedCornerShape(4.dp),
                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp)
            ) {
                Text("PING", color = brightColor, fontSize = 9.sp, fontFamily = FontFamily.Monospace)
            }
            Spacer(Modifier.width(6.dp))
            Button(
                onClick = { onRevoke(node.deviceId) },
                colors = ButtonDefaults.buttonColors(containerColor = JarvisColors.RedPrimary.copy(alpha = 0.2f)),
                shape = RoundedCornerShape(4.dp),
                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp)
            ) {
                Text("REVOKE", color = JarvisColors.RedBright, fontSize = 9.sp, fontFamily = FontFamily.Monospace)
            }
        }
    }
}
