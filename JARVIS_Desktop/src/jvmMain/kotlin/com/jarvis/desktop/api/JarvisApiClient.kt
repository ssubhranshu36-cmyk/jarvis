package com.jarvis.desktop.api

import com.jarvis.desktop.model.*
import com.jarvis.desktop.ui.components.DeviceNode
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.time.Duration
import java.util.UUID

class JarvisApiClient(
    private val baseUrl: String = "http://127.0.0.1:8000",
    private val authToken: String = "JARVIS-MK7-SECURE-KEY-2026",
    val deviceId: String = "windows_desktop_node_01"
) {

    private val client = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(4))
        .build()

    // Offline Directive Queue
    private val offlineInteractionsQueue = mutableListOf<JSONObject>()
    private val offlineMemoriesQueue = mutableListOf<JSONObject>()
    private var lastSyncTimestamp: String = "1970-01-01T00:00:00Z"

    private fun newRequestBuilder(path: String): HttpRequest.Builder {
        return HttpRequest.newBuilder()
            .uri(URI.create("$baseUrl$path"))
            .header("X-Jarvis-Token", authToken)
            .timeout(Duration.ofSeconds(6))
    }

    suspend fun registerSelf(): Result<Boolean> = withContext(Dispatchers.IO) {
        try {
            val payload = JSONObject().apply {
                put("device_id", deviceId)
                put("device_name", "JARVIS MK-VII Windows Core")
                put("platform", "windows")
                put("capabilities", "voice,display,process_execution,hud")
            }
            val request = newRequestBuilder("/api/devices/register")
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(payload.toString()))
                .build()

            val resp = client.send(request, HttpResponse.BodyHandlers.ofString())
            Result.success(resp.statusCode() in 200..299)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun checkStatus(): Result<SystemTelemetry> = withContext(Dispatchers.IO) {
        try {
            val request = newRequestBuilder("/api/status?device_id=$deviceId")
                .GET()
                .build()

            val response = client.send(request, HttpResponse.BodyHandlers.ofString())
            if (response.statusCode() in 200..299) {
                val json = JSONObject(response.body())
                val cpuObj = json.optJSONObject("cpu") ?: JSONObject()
                val memObj = json.optJSONObject("memory") ?: JSONObject()
                val batObj = json.optJSONObject("battery") ?: JSONObject()
                val osObj = json.optJSONObject("os") ?: JSONObject()

                val telem = SystemTelemetry(
                    status = json.optString("status", "ONLINE"),
                    cpu = CpuInfo(
                        percent = cpuObj.optDouble("percent", 0.0),
                        cores = cpuObj.optInt("cores", 8),
                        freqMhz = cpuObj.optDouble("frequency_mhz", 0.0)
                    ),
                    memory = MemoryInfo(
                        totalGb = memObj.optDouble("total_gb", 16.0),
                        usedGb = memObj.optDouble("used_gb", 8.0),
                        freeGb = memObj.optDouble("free_gb", 8.0),
                        percent = memObj.optDouble("percent", 50.0)
                    ),
                    battery = BatteryInfo(
                        percent = batObj.optInt("percent", 100),
                        charging = batObj.optBoolean("charging", true)
                    ),
                    os = OsInfo(
                        system = osObj.optString("system", "Windows"),
                        release = osObj.optString("release", "11"),
                        hostname = osObj.optString("hostname", "LOCAL_NODE")
                    ),
                    timestamp = json.optString("timestamp", "")
                )
                Result.success(telem)
            } else {
                Result.failure(Exception("HTTP ${response.statusCode()}: ${response.body()}"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun sendChat(
        message: String,
        conversationId: String = "primary_session",
        speak: Boolean = false
    ): Result<Pair<String, String>> = withContext(Dispatchers.IO) {
        try {
            val payload = JSONObject().apply {
                put("message", message)
                put("client", "desktop")
                put("device_id", deviceId)
                put("conversation_id", conversationId)
                put("speak", speak)
            }

            val request = newRequestBuilder("/api/chat")
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(payload.toString()))
                .build()

            val response = client.send(request, HttpResponse.BodyHandlers.ofString())
            if (response.statusCode() in 200..299) {
                val json = JSONObject(response.body())
                val reply = json.optString("reply", "Directive processed.")
                val intent = json.optString("intent", "general")
                Result.success(Pair(reply, intent))
            } else {
                Result.failure(Exception("Server returned ${response.statusCode()}"))
            }
        } catch (e: Exception) {
            // Offline fallback: enqueue directive
            val offlineItem = JSONObject().apply {
                put("interaction_uuid", UUID.randomUUID().toString())
                put("timestamp", java.time.Instant.now().toString())
                put("conversation_id", conversationId)
                put("prompt", message)
                put("reply", "Local offline cache executed.")
                put("intent", "offline_directive")
                put("success", true)
            }
            offlineInteractionsQueue.add(offlineItem)
            Result.success(Pair("[OFFLINE MATRIX] Directive queued in local outbox: $message", "offline_queued"))
        }
    }

    suspend fun executeCommand(command: String): Result<Pair<Boolean, String>> = withContext(Dispatchers.IO) {
        try {
            val payload = JSONObject().apply {
                put("command", command)
                put("device_id", deviceId)
            }

            val request = newRequestBuilder("/api/command")
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(payload.toString()))
                .build()

            val response = client.send(request, HttpResponse.BodyHandlers.ofString())
            if (response.statusCode() in 200..299) {
                val json = JSONObject(response.body())
                val success = json.optBoolean("success", true)
                val output = json.optString("output", "Command executed.")
                Result.success(Pair(success, output))
            } else {
                Result.failure(Exception("HTTP ${response.statusCode()}"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun fetchHistory(limit: Int = 40, conversationId: String? = null): Result<List<ChatMessage>> = withContext(Dispatchers.IO) {
        try {
            val url = if (conversationId != null) "/api/history?limit=$limit&conversation_id=$conversationId" else "/api/history?limit=$limit"
            val request = newRequestBuilder(url).GET().build()

            val response = client.send(request, HttpResponse.BodyHandlers.ofString())
            if (response.statusCode() in 200..299) {
                val json = JSONObject(response.body())
                val array = json.optJSONArray("history") ?: JSONArray()
                val list = mutableListOf<ChatMessage>()
                for (i in 0 until array.length()) {
                    val item = array.getJSONObject(i)
                    val dev = item.optString("device_id", "")
                    val isAndroid = item.optString("client_type") == "android" || dev.contains("android")
                    list.add(
                        ChatMessage(
                            id = item.optLong("id", System.currentTimeMillis()),
                            sender = if (isAndroid) "ANDROID_NODE" else "USER",
                            text = item.optString("prompt", ""),
                            timestamp = item.optString("timestamp", ""),
                            intent = item.optString("intent", "general")
                        )
                    )
                    list.add(
                        ChatMessage(
                            id = item.optLong("id", System.currentTimeMillis()) + 1,
                            sender = "JARVIS",
                            text = item.optString("reply", ""),
                            timestamp = item.optString("timestamp", ""),
                            intent = item.optString("intent", "general")
                        )
                    )
                }
                Result.success(list)
            } else {
                Result.failure(Exception("HTTP ${response.statusCode()}"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun fetchMemory(): Result<List<MemoryEntry>> = withContext(Dispatchers.IO) {
        try {
            val request = newRequestBuilder("/api/memory").GET().build()
            val response = client.send(request, HttpResponse.BodyHandlers.ofString())
            if (response.statusCode() in 200..299) {
                val json = JSONObject(response.body())
                val memoriesObj = json.optJSONObject("memories") ?: JSONObject()
                val list = mutableListOf<MemoryEntry>()
                val keys = memoriesObj.keys()
                while (keys.hasNext()) {
                    val k = keys.next()
                    val vObj = memoriesObj.getJSONObject(k)
                    list.add(
                        MemoryEntry(
                            key = k,
                            value = vObj.optString("value", ""),
                            updatedAt = vObj.optString("updated_at", ""),
                            sourceClient = vObj.optString("source_client", "shared")
                        )
                    )
                }
                Result.success(list)
            } else {
                Result.failure(Exception("HTTP ${response.statusCode()}"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun saveMemory(key: String, value: String): Result<Boolean> = withContext(Dispatchers.IO) {
        try {
            val payload = JSONObject().apply {
                put("key", key)
                put("value", value)
                put("client", "desktop")
                put("device_id", deviceId)
                put("approval_status", "approved")
            }

            val request = newRequestBuilder("/api/memory")
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(payload.toString()))
                .build()

            val response = client.send(request, HttpResponse.BodyHandlers.ofString())
            Result.success(response.statusCode() in 200..299)
        } catch (e: Exception) {
            // Offline fallback
            offlineMemoriesQueue.add(JSONObject().apply {
                put("key", key)
                put("value", value)
                put("approval_status", "approved")
                put("updated_at", java.time.Instant.now().toString())
            })
            Result.success(true)
        }
    }

    suspend fun clearMemory(): Result<Boolean> = withContext(Dispatchers.IO) {
        try {
            val request = newRequestBuilder("/api/memory").DELETE().build()
            val response = client.send(request, HttpResponse.BodyHandlers.ofString())
            Result.success(response.statusCode() in 200..299)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    // --- Device Management API ---
    suspend fun fetchDevices(): Result<List<DeviceNode>> = withContext(Dispatchers.IO) {
        try {
            val request = newRequestBuilder("/api/devices").GET().build()
            val response = client.send(request, HttpResponse.BodyHandlers.ofString())
            if (response.statusCode() in 200..299) {
                val json = JSONObject(response.body())
                val arr = json.optJSONArray("devices") ?: JSONArray()
                val list = mutableListOf<DeviceNode>()
                for (i in 0 until arr.length()) {
                    val d = arr.getJSONObject(i)
                    list.add(
                        DeviceNode(
                            deviceId = d.optString("device_id", ""),
                            deviceName = d.optString("device_name", ""),
                            platform = d.optString("platform", "windows"),
                            ipAddress = d.optString("ip_address", "127.0.0.1"),
                            lastSeen = d.optString("last_seen", ""),
                            isActive = d.optInt("is_active", 1) == 1,
                            capabilities = d.optString("capabilities", "")
                        )
                    )
                }
                Result.success(list)
            } else {
                Result.failure(Exception("HTTP ${response.statusCode()}"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun pingDevice(targetDeviceId: String): Result<Boolean> = withContext(Dispatchers.IO) {
        try {
            val payload = JSONObject().apply { put("device_id", targetDeviceId) }
            val request = newRequestBuilder("/api/devices/ping")
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(payload.toString()))
                .build()
            val response = client.send(request, HttpResponse.BodyHandlers.ofString())
            Result.success(response.statusCode() in 200..299)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun revokeDevice(targetDeviceId: String): Result<Boolean> = withContext(Dispatchers.IO) {
        try {
            val request = newRequestBuilder("/api/devices/$targetDeviceId").DELETE().build()
            val response = client.send(request, HttpResponse.BodyHandlers.ofString())
            Result.success(response.statusCode() in 200..299)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    // --- Two-Way Delta Sync ---
    suspend fun syncData(): Result<Int> = withContext(Dispatchers.IO) {
        try {
            val payload = JSONObject().apply {
                put("device_id", deviceId)
                put("client_type", "desktop")
                put("last_sync_timestamp", lastSyncTimestamp)
                put("pending_interactions", JSONArray(offlineInteractionsQueue))
                put("pending_memories", JSONArray(offlineMemoriesQueue))
            }

            val request = newRequestBuilder("/api/sync")
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(payload.toString()))
                .build()

            val response = client.send(request, HttpResponse.BodyHandlers.ofString())
            if (response.statusCode() in 200..299) {
                val json = JSONObject(response.body())
                lastSyncTimestamp = json.optString("sync_timestamp", lastSyncTimestamp)
                
                // Clear successfully synced offline queues
                offlineInteractionsQueue.clear()
                offlineMemoriesQueue.clear()

                val newInteractions = json.optJSONArray("new_interactions")?.length() ?: 0
                val newMemories = json.optJSONArray("new_memories")?.length() ?: 0
                Result.success(newInteractions + newMemories)
            } else {
                Result.failure(Exception("Sync failed HTTP ${response.statusCode()}"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun fetchSettings(): Result<ClientSettings> = withContext(Dispatchers.IO) {
        try {
            val request = newRequestBuilder("/api/settings").GET().build()
            val response = client.send(request, HttpResponse.BodyHandlers.ofString())
            if (response.statusCode() in 200..299) {
                val json = JSONObject(response.body())
                val setObj = json.optJSONObject("settings") ?: JSONObject()
                val settings = ClientSettings(
                    voiceEnabled = setObj.optString("voice_enabled", "true") == "true",
                    soundEffects = setObj.optString("sound_effects", "true") == "true",
                    tacticalNightMode = setObj.optString("tactical_hud_mode", "normal") == "night",
                    allowAppLaunching = setObj.optString("allow_app_launching", "true") == "true"
                )
                Result.success(settings)
            } else {
                Result.failure(Exception("HTTP ${response.statusCode()}"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun updateSettings(settings: ClientSettings): Result<Boolean> = withContext(Dispatchers.IO) {
        try {
            val payload = JSONObject().apply {
                put("voice_enabled", settings.voiceEnabled.toString())
                put("sound_effects", settings.soundEffects.toString())
                put("tactical_hud_mode", if (settings.tacticalNightMode) "night" else "normal")
                put("allow_app_launching", settings.allowAppLaunching.toString())
            }

            val request = newRequestBuilder("/api/settings")
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(payload.toString()))
                .build()

            val response = client.send(request, HttpResponse.BodyHandlers.ofString())
            Result.success(response.statusCode() in 200..299)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }
}
