package com.jarvis.desktop.voice

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

class VoiceManager {

    private var isMuted = false

    fun setMuted(muted: Boolean) {
        this.isMuted = muted
    }

    suspend fun speak(text: String) = withContext(Dispatchers.IO) {
        if (isMuted || text.isBlank()) return@withContext

        try {
            // Clean text for PowerShell SAPI execution
            val sanitized = text.replace("'", "''").replace("\"", "\\\"").replace("\n", " ")
            val script = "Add-Type -AssemblyName System.Speech; \$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; \$s.Rate = 1; \$s.Speak('$sanitized')"
            
            val pb = ProcessBuilder("powershell", "-NoProfile", "-Command", script)
            pb.redirectErrorStream(true)
            val proc = pb.start()
            proc.waitFor()
        } catch (e: Exception) {
            println("Voice synthesis exception: ${e.message}")
        }
    }
}
