package com.example.jarvishud

import android.content.Context
import android.os.Handler
import android.os.Looper
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.util.UUID
import java.util.concurrent.Executors

class JarvisAndroidSyncClient(private val context: Context) {

    private val executor = Executors.newSingleThreadExecutor()
    private val mainHandler = Handler(Looper.getMainLooper())

    // Configurable backend URL: defaults to local loopback / LAN host
    var serverBaseUrl: String = "http://10.0.2.2:8000" // 10.0.2.2 is host loopback for Android emulator, or LAN IP on device
    val authToken: String = "JARVIS-MK7-SECURE-KEY-2026"
    val deviceId: String = "android_tactical_node_01"
    val deviceName: String = "JARVIS Android Tactical HUD"

    var isServerOnline: Boolean = false
        private set

    private val prefs = context.getSharedPreferences("jarvis_offline_cache", Context.MODE_PRIVATE)

    interface Callback<T> {
        fun onSuccess(result: T)
        fun onError(error: String)
    }

    fun registerDevice(callback: Callback<Boolean>? = null) {
        executor.execute {
            try {
                val payload = JSONObject().apply {
                    put("device_id", deviceId)
                    put("device_name", deviceName)
                    put("platform", "android")
                    put("capabilities", "voice,gyroscope,camera,hud")
                }
                val resp = executePost("/api/devices/register", payload.toString())
                isServerOnline = resp != null
                mainHandler.post {
                    if (isServerOnline) callback?.onSuccess(true)
                    else callback?.onError("Host unreachable")
                }
            } catch (e: Exception) {
                isServerOnline = false
                mainHandler.post { callback?.onError(e.message ?: "Registration error") }
            }
        }
    }

    fun sendVoiceDirective(
        directive: String,
        conversationId: String = "primary_session",
        callback: Callback<Pair<String, String>>
    ) {
        executor.execute {
            try {
                val payload = JSONObject().apply {
                    put("message", directive)
                    put("client", "android")
                    put("device_id", deviceId)
                    put("conversation_id", conversationId)
                    put("speak", false)
                }

                val responseStr = executePost("/api/chat", payload.toString(), timeoutMs = 4000)
                if (responseStr != null) {
                    val json = JSONObject(responseStr)
                    val reply = json.optString("reply", "Directive processed.")
                    val intent = json.optString("intent", "general")
                    isServerOnline = true
                    mainHandler.post { callback.onSuccess(Pair(reply, intent)) }
                } else {
                    // Offline fallback
                    queueOfflineDirective(directive, conversationId)
                    isServerOnline = false
                    mainHandler.post {
                        callback.onSuccess(Pair("[LOCAL OFFLINE] Directive queued for sync: $directive", "offline_queued"))
                    }
                }
            } catch (e: Exception) {
                queueOfflineDirective(directive, conversationId)
                isServerOnline = false
                mainHandler.post {
                    callback.onSuccess(Pair("[LOCAL OFFLINE] Network unreachable. Directive queued.", "offline_queued"))
                }
            }
        }
    }

    fun syncWithBackend(callback: Callback<Int>? = null) {
        executor.execute {
            try {
                val pendingList = getPendingDirectives()
                val lastSyncTime = prefs.getString("last_sync_time", "1970-01-01T00:00:00Z")

                val payload = JSONObject().apply {
                    put("device_id", deviceId)
                    put("client_type", "android")
                    put("last_sync_timestamp", lastSyncTime)
                    put("pending_interactions", pendingList)
                    put("pending_memories", JSONArray())
                }

                val resp = executePost("/api/sync", payload.toString(), timeoutMs = 4000)
                if (resp != null) {
                    val json = JSONObject(resp)
                    val newSyncTime = json.optString("sync_timestamp", "")
                    prefs.edit()
                        .putString("last_sync_time", newSyncTime)
                        .remove("pending_directives")
                        .apply()

                    val newCount = (json.optJSONArray("new_interactions")?.length() ?: 0)
                    isServerOnline = true
                    mainHandler.post { callback?.onSuccess(newCount) }
                } else {
                    isServerOnline = false
                    mainHandler.post { callback?.onError("Sync host unreachable") }
                }
            } catch (e: Exception) {
                isServerOnline = false
                mainHandler.post { callback?.onError(e.message ?: "Sync error") }
            }
        }
    }

    private fun queueOfflineDirective(prompt: String, convId: String) {
        val currentArr = getPendingDirectives()
        val item = JSONObject().apply {
            put("interaction_uuid", UUID.randomUUID().toString())
            put("timestamp", java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", java.util.Locale.US).apply {
                timeZone = java.util.TimeZone.getTimeZone("UTC")
            }.format(java.util.Date()))
            put("conversation_id", convId)
            put("prompt", prompt)
            put("reply", "Executed in offline mode")
            put("intent", "offline_directive")
            put("success", true)
        }
        currentArr.put(item)
        prefs.edit().putString("pending_directives", currentArr.toString()).apply()
    }

    private fun getPendingDirectives(): JSONArray {
        val str = prefs.getString("pending_directives", "[]") ?: "[]"
        return try {
            JSONArray(str)
        } catch (_: Exception) {
            JSONArray()
        }
    }

    private fun executePost(path: String, jsonBody: String, timeoutMs: Int = 4000): String? {
        val url = URL("$serverBaseUrl$path")
        val conn = url.openConnection() as HttpURLConnection
        try {
            conn.requestMethod = "POST"
            conn.connectTimeout = timeoutMs
            conn.readTimeout = timeoutMs
            conn.doOutput = true
            conn.setRequestProperty("Content-Type", "application/json")
            conn.setRequestProperty("X-Jarvis-Token", authToken)

            OutputStreamWriter(conn.outputStream).use { writer ->
                writer.write(jsonBody)
                writer.flush()
            }

            if (conn.responseCode in 200..299) {
                BufferedReader(InputStreamReader(conn.inputStream)).use { reader ->
                    return reader.readText()
                }
            }
            return null
        } catch (_: Exception) {
            return null
        } finally {
            conn.disconnect()
        }
    }
}
