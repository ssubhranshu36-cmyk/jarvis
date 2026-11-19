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
import com.jarvis.desktop.model.ChatMessage
import com.jarvis.desktop.model.MemoryEntry
import com.jarvis.desktop.ui.theme.JarvisColors

@Composable
fun HistoryAndMemoryDrawer(
    isOpen: Boolean,
    onClose: () -> Unit,
    historyList: List<ChatMessage>,
    memoryList: List<MemoryEntry>,
    nightMode: Boolean,
    onAddMemory: (String, String) -> Unit,
    onClearMemory: () -> Unit,
    modifier: Modifier = Modifier
) {
    if (!isOpen) return

    val primaryColor = if (nightMode) JarvisColors.RedPrimary else JarvisColors.CyanPrimary
    val brightColor = if (nightMode) JarvisColors.RedBright else JarvisColors.CyanBright
    val dimColor = if (nightMode) JarvisColors.RedDim else JarvisColors.CyanDim

    var selectedTab by remember { mutableStateOf(0) } // 0 = History, 1 = Shared Memory
    var newKey by remember { mutableStateOf("") }
    var newValue by remember { mutableStateOf("") }

    Box(
        modifier = modifier
            .fillMaxHeight()
            .width(420.dp)
            .clip(RoundedCornerShape(topStart = 16.dp, bottomStart = 16.dp))
            .background(JarvisColors.HeaderBg.copy(alpha = 0.96f))
            .border(1.dp, primaryColor.copy(alpha = 0.5f), RoundedCornerShape(topStart = 16.dp, bottomStart = 16.dp))
            .padding(16.dp)
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            // Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "NEURAL DATABASE // TELEMETRY",
                    color = brightColor,
                    fontSize = 12.sp,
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

            Spacer(Modifier.height(12.dp))

            // Tab Switcher
            Row(modifier = Modifier.fillMaxWidth()) {
                TabButton(
                    title = "COMMAND LOGS",
                    selected = selectedTab == 0,
                    primaryColor = primaryColor,
                    brightColor = brightColor,
                    onClick = { selectedTab = 0 },
                    modifier = Modifier.weight(1f)
                )
                Spacer(Modifier.width(8.dp))
                TabButton(
                    title = "CROSS-DEVICE MEMORY",
                    selected = selectedTab == 1,
                    primaryColor = primaryColor,
                    brightColor = brightColor,
                    onClick = { selectedTab = 1 },
                    modifier = Modifier.weight(1f)
                )
            }

            Spacer(Modifier.height(14.dp))

            // Content
            if (selectedTab == 0) {
                // Command History
                if (historyList.isEmpty()) {
                    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        Text(
                            text = "No recorded commands yet.",
                            color = JarvisColors.TextMuted,
                            fontSize = 12.sp,
                            fontFamily = FontFamily.Monospace
                        )
                    }
                } else {
                    LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(historyList) { item ->
                            HistoryRow(item, primaryColor, brightColor)
                        }
                    }
                }
            } else {
                // Shared Memory View & Add
                Column(modifier = Modifier.fillMaxSize()) {
                    // Add Memory Form
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(8.dp))
                            .background(JarvisColors.CardBg)
                            .border(1.dp, dimColor.copy(alpha = 0.35f), RoundedCornerShape(8.dp))
                            .padding(10.dp)
                    ) {
                        Text(
                            text = "+ ADD SHARED MEMORY PARAMETER",
                            color = primaryColor,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace
                        )
                        Spacer(Modifier.height(6.dp))
                        Row(modifier = Modifier.fillMaxWidth()) {
                            BasicTextField(
                                value = newKey,
                                onValueChange = { newKey = it },
                                textStyle = TextStyle(color = brightColor, fontSize = 11.sp, fontFamily = FontFamily.Monospace),
                                cursorBrush = SolidColor(brightColor),
                                decorationBox = { inner ->
                                    if (newKey.isEmpty()) Text("Key (e.g. suit_mode)", color = JarvisColors.TextMuted, fontSize = 11.sp)
                                    inner()
                                },
                                modifier = Modifier
                                    .weight(1f)
                                    .background(JarvisColors.PanelBg)
                                    .padding(6.dp)
                            )
                            Spacer(Modifier.width(6.dp))
                            BasicTextField(
                                value = newValue,
                                onValueChange = { newValue = it },
                                textStyle = TextStyle(color = brightColor, fontSize = 11.sp, fontFamily = FontFamily.Monospace),
                                cursorBrush = SolidColor(brightColor),
                                decorationBox = { inner ->
                                    if (newValue.isEmpty()) Text("Value", color = JarvisColors.TextMuted, fontSize = 11.sp)
                                    inner()
                                },
                                modifier = Modifier
                                    .weight(1.5f)
                                    .background(JarvisColors.PanelBg)
                                    .padding(6.dp)
                            )
                        }
                        Spacer(Modifier.height(6.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.End
                        ) {
                            Button(
                                onClick = {
                                    if (newKey.isNotBlank() && newValue.isNotBlank()) {
                                        onAddMemory(newKey.trim(), newValue.trim())
                                        newKey = ""
                                        newValue = ""
                                    }
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = primaryColor.copy(alpha = 0.25f)),
                                shape = RoundedCornerShape(4.dp),
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp)
                            ) {
                                Text("COMMIT", color = brightColor, fontSize = 10.sp, fontFamily = FontFamily.Monospace)
                            }
                        }
                    }

                    Spacer(Modifier.height(10.dp))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "SYNCED WITH ANDROID NODE (${memoryList.size})",
                            color = primaryColor,
                            fontSize = 10.sp,
                            fontFamily = FontFamily.Monospace,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "PURGE",
                            color = JarvisColors.Amber,
                            fontSize = 10.sp,
                            fontFamily = FontFamily.Monospace,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.clickable { onClearMemory() }
                        )
                    }

                    Spacer(Modifier.height(8.dp))

                    if (memoryList.isEmpty()) {
                        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                            Text(
                                text = "Cross-client memory is empty.",
                                color = JarvisColors.TextMuted,
                                fontSize = 12.sp,
                                fontFamily = FontFamily.Monospace
                            )
                        }
                    } else {
                        LazyColumn(
                            modifier = Modifier.fillMaxSize(),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            items(memoryList) { entry ->
                                MemoryRow(entry, primaryColor, brightColor)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun TabButton(
    title: String,
    selected: Boolean,
    primaryColor: Color,
    brightColor: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(6.dp))
            .background(if (selected) primaryColor.copy(alpha = 0.25f) else JarvisColors.PanelBg)
            .border(1.dp, if (selected) primaryColor else primaryColor.copy(alpha = 0.2f), RoundedCornerShape(6.dp))
            .clickable(onClick = onClick)
            .padding(vertical = 8.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = title,
            color = if (selected) brightColor else JarvisColors.TextMuted,
            fontSize = 10.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = FontFamily.Monospace
        )
    }
}

@Composable
private fun HistoryRow(item: ChatMessage, primaryColor: Color, brightColor: Color) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(6.dp))
            .background(JarvisColors.CardBg)
            .border(1.dp, primaryColor.copy(alpha = 0.25f), RoundedCornerShape(6.dp))
            .padding(8.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(
                text = item.sender,
                color = if (item.sender == "JARVIS") brightColor else primaryColor,
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Monospace
            )
            Text(
                text = item.intent.uppercase(),
                color = JarvisColors.TextMuted,
                fontSize = 9.sp,
                fontFamily = FontFamily.Monospace
            )
        }
        Spacer(Modifier.height(4.dp))
        Text(
            text = item.text,
            color = JarvisColors.TextBright,
            fontSize = 11.sp,
            fontFamily = FontFamily.Monospace
        )
    }
}

@Composable
private fun MemoryRow(entry: MemoryEntry, primaryColor: Color, brightColor: Color) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(6.dp))
            .background(JarvisColors.CardBg)
            .border(1.dp, primaryColor.copy(alpha = 0.25f), RoundedCornerShape(6.dp))
            .padding(8.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(
                text = entry.key,
                color = brightColor,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Monospace
            )
            Text(
                text = "[${entry.sourceClient.uppercase()}]",
                color = primaryColor.copy(alpha = 0.7f),
                fontSize = 9.sp,
                fontFamily = FontFamily.Monospace
            )
        }
        Spacer(Modifier.height(3.dp))
        Text(
            text = entry.value,
            color = JarvisColors.TextBright,
            fontSize = 11.sp,
            fontFamily = FontFamily.Monospace
        )
    }
}
