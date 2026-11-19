package com.example.jarvishud

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.view.MotionEvent
import android.view.View
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

class MainActivity : AppCompatActivity(), SensorEventListener {

    private lateinit var hudView: HudView
    private lateinit var syncClient: JarvisAndroidSyncClient
    private var sensorManager: SensorManager? = null
    private var gyroscopeSensor: Sensor? = null
    private var speechRecognizer: SpeechRecognizer? = null
    private var isListening = false
    private val mainHandler = Handler(Looper.getMainLooper())

    // Telemetry & State
    var batteryLevel: Int = 100
    var isCharging: Boolean = false
    var isNightMode: Boolean = false
    var isScanning: Boolean = true
    var currentState: String = "IDLE"
    var speechStatusText: String = "JARVIS: STANDBY // READY"
    var transcriptText: String = "Tap core to activate vocal matrix"

    // Parallax sensor offsets with smoothing
    var tiltX: Float = 0f
    var tiltY: Float = 0f
    private val filterAlpha = 0.15f

    // Microphone permission request launcher
    private val requestAudioPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { isGranted: Boolean ->
        if (isGranted) {
            initSpeechRecognizer()
            startListening()
        } else {
            speechStatusText = "MIC PERMISSION REQUIRED"
            hudView.postInvalidate()
            Toast.makeText(this, "Microphone access is required for voice input", Toast.LENGTH_SHORT).show()
        }
    }

    // Battery BroadcastReceiver
    private val batteryReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            intent?.let {
                val level = it.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
                val scale = it.getIntExtra(BatteryManager.EXTRA_SCALE, -1)
                if (level >= 0 && scale > 0) {
                    batteryLevel = (level * 100) / scale
                }
                val status = it.getIntExtra(BatteryManager.EXTRA_STATUS, -1)
                isCharging = status == BatteryManager.BATTERY_STATUS_CHARGING ||
                        status == BatteryManager.BATTERY_STATUS_FULL
                hudView.postInvalidate()
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Set fullscreen immersive display
        window.decorView.systemUiVisibility = (
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        or View.SYSTEM_UI_FLAG_FULLSCREEN
                        or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                )

        hudView = HudView(this)
        setContentView(hudView)

        // Initialize Cross-Device Backend Sync Client
        syncClient = JarvisAndroidSyncClient(this)
        syncClient.registerDevice()

        // Sensors
        sensorManager = getSystemService(Context.SENSOR_SERVICE) as? SensorManager
        gyroscopeSensor = sensorManager?.getDefaultSensor(Sensor.TYPE_GYROSCOPE)
            ?: sensorManager?.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)

        checkAndRequestAudioPermission()
    }

    override fun onResume() {
        super.onResume()
        hudView.startAnimation()
        syncClient.syncWithBackend()

        gyroscopeSensor?.let { sensor ->
            sensorManager?.registerListener(this, sensor, SensorManager.SENSOR_DELAY_GAME)
        }

        val filter = IntentFilter(Intent.ACTION_BATTERY_CHANGED)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(batteryReceiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED)
        } else {
            registerReceiver(batteryReceiver, filter)
        }
    }

    override fun onPause() {
        super.onPause()
        hudView.stopAnimation()
        sensorManager?.unregisterListener(this)
        try {
            unregisterReceiver(batteryReceiver)
        } catch (_: Exception) {}
        stopListening()
    }

    override fun onDestroy() {
        super.onDestroy()
        speechRecognizer?.destroy()
        speechRecognizer = null
    }

    // Parallax sensor updates
    override fun onSensorChanged(event: SensorEvent?) {
        event?.let {
            if (it.sensor.type == Sensor.TYPE_GYROSCOPE) {
                val targetX = -it.values[1] * 20f
                val targetY = -it.values[0] * 20f
                tiltX += (targetX - tiltX) * filterAlpha
                tiltY += (targetY - tiltY) * filterAlpha
                tiltX = tiltX.coerceIn(-40f, 40f)
                tiltY = tiltY.coerceIn(-40f, 40f)
            } else if (it.sensor.type == Sensor.TYPE_ROTATION_VECTOR) {
                val targetX = -it.values[1] * 35f
                val targetY = -it.values[0] * 35f
                tiltX += (targetX - tiltX) * filterAlpha
                tiltY += (targetY - tiltY) * filterAlpha
                tiltX = tiltX.coerceIn(-40f, 40f)
                tiltY = tiltY.coerceIn(-40f, 40f)
            }
        }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}

    // Speech Recognition
    private fun checkAndRequestAudioPermission() {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
            == PackageManager.PERMISSION_GRANTED
        ) {
            initSpeechRecognizer()
        } else {
            requestAudioPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
        }
    }

    private fun initSpeechRecognizer() {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            speechStatusText = "SPEECH RECOGNITION UNAVAILABLE"
            hudView.postInvalidate()
            return
        }

        speechRecognizer?.destroy()
        speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this).apply {
            setRecognitionListener(object : RecognitionListener {
                override fun onReadyForSpeech(params: Bundle?) {
                    isListening = true
                    currentState = "LISTENING"
                    speechStatusText = "JARVIS: LISTENING..."
                    transcriptText = "Listening... speak now"
                    hudView.postInvalidate()
                }

                override fun onBeginningOfSpeech() {
                    transcriptText = "Transmitting voice stream..."
                    hudView.postInvalidate()
                }

                override fun onRmsChanged(rmsdB: Float) {}
                override fun onBufferReceived(buffer: ByteArray?) {}
                override fun onEndOfSpeech() {
                    isListening = false
                    currentState = "PROCESSING"
                    speechStatusText = "JARVIS: ANALYZING DIRECTIVE..."
                    hudView.postInvalidate()
                }

                override fun onError(error: Int) {
                    isListening = false
                    currentState = "IDLE"
                    speechStatusText = "JARVIS: READY // AWAITING COMMAND"
                    transcriptText = "Command timeout // Tap to retry"
                    hudView.postInvalidate()
                }

                override fun onResults(results: Bundle?) {
                    isListening = false
                    val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    if (!matches.isNullOrEmpty()) {
                        val command = matches[0].lowercase(Locale.getDefault())
                        executeVoiceCommand(command)
                    } else {
                        currentState = "IDLE"
                        speechStatusText = "JARVIS: READY"
                        transcriptText = "No command recognized"
                        hudView.postInvalidate()
                    }
                }

                override fun onPartialResults(partialResults: Bundle?) {}
                override fun onEvent(eventType: Int, params: Bundle?) {}
            })
        }
    }

    fun startListening() {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
            != PackageManager.PERMISSION_GRANTED
        ) {
            checkAndRequestAudioPermission()
            return
        }

        if (speechRecognizer == null) {
            initSpeechRecognizer()
        }

        try {
            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault())
                putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
                putExtra(RecognizerIntent.EXTRA_PROMPT, "JARVIS is receptive...")
            }
            speechRecognizer?.startListening(intent)
        } catch (_: Exception) {
            speechStatusText = "LISTENER FAILED"
            hudView.postInvalidate()
        }
    }

    fun stopListening() {
        try {
            speechRecognizer?.stopListening()
        } catch (_: Exception) {}
        isListening = false
        currentState = "IDLE"
    }

    fun toggleVoiceListening() {
        if (isListening) {
            stopListening()
            speechStatusText = "JARVIS: STANDBY // READY"
            transcriptText = "Vocal matrix returned to standby"
            hudView.postInvalidate()
        } else {
            startListening()
        }
    }

    private fun executeVoiceCommand(command: String) {
        currentState = "EXECUTING"
        speechStatusText = "EXECUTING: ${command.uppercase(Locale.getDefault())}"
        transcriptText = "\"$command\""
        hudView.postInvalidate()

        when {
            command.contains("camera") -> {
                safeLaunchIntent(Intent(MediaStore.ACTION_IMAGE_CAPTURE), "Camera")
            }
            command.contains("settings") -> {
                safeLaunchIntent(Intent(Settings.ACTION_SETTINGS), "Settings")
            }
            command.contains("youtube") -> {
                val appIntent = Intent(Intent.ACTION_VIEW, Uri.parse("vnd.youtube:"))
                val webIntent = Intent(Intent.ACTION_VIEW, Uri.parse("https://www.youtube.com"))
                safeLaunchIntentWithFallback(appIntent, webIntent, "YouTube")
            }
            command.contains("maps") -> {
                val mapIntent = Intent(Intent.ACTION_VIEW, Uri.parse("geo:0,0?q=current+location"))
                val webIntent = Intent(Intent.ACTION_VIEW, Uri.parse("https://maps.google.com"))
                safeLaunchIntentWithFallback(mapIntent, webIntent, "Maps")
            }
            command.contains("google") || command.contains("search") -> {
                val query = command.replace("google", "").replace("search", "").trim()
                val searchIntent = if (query.isNotEmpty()) {
                    Intent(Intent.ACTION_WEB_SEARCH).apply {
                        putExtra(android.app.SearchManager.QUERY, query)
                    }
                } else {
                    Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com"))
                }
                safeLaunchIntent(searchIntent, "Web Search")
            }
            command.contains("night") || command.contains("red") -> {
                isNightMode = true
                speechStatusText = "PROTOCOL RED ACTIVE // NIGHT MODE"
                hudView.postInvalidate()
            }
            command.contains("day") || command.contains("cyan") || command.contains("blue") -> {
                isNightMode = false
                speechStatusText = "CORE RESTORED // TACTICAL CYAN"
                hudView.postInvalidate()
            }
            command.contains("scan") -> {
                isScanning = !isScanning
                speechStatusText = if (isScanning) "SCANNER ENGAGED" else "SCANNER OFFLINE"
                hudView.postInvalidate()
            }
            else -> {
                speechStatusText = "TRANSMITTING TO CORE..."
                currentState = "PROCESSING"
                hudView.postInvalidate()

                syncClient.sendVoiceDirective(command, "primary_session", object : JarvisAndroidSyncClient.Callback<Pair<String, String>> {
                    override fun onSuccess(result: Pair<String, String>) {
                        speechStatusText = result.first
                        currentState = "SUCCESS"
                        hudView.postInvalidate()
                    }

                    override fun onError(error: String) {
                        speechStatusText = "LOCAL FALLBACK // QUEUED"
                        currentState = "IDLE"
                        hudView.postInvalidate()
                    }
                })
            }
        }

        mainHandler.postDelayed({
            if (!isListening) {
                currentState = "IDLE"
                speechStatusText = "JARVIS: READY // AWAITING COMMAND"
                hudView.postInvalidate()
            }
        }, 3500)
    }

    private fun safeLaunchIntent(intent: Intent, appName: String) {
        try {
            startActivity(intent)
        } catch (_: Exception) {
            Toast.makeText(this, "Unable to open $appName", Toast.LENGTH_SHORT).show()
        }
    }

    private fun safeLaunchIntentWithFallback(primary: Intent, fallback: Intent, appName: String) {
        try {
            startActivity(primary)
        } catch (_: Exception) {
            try {
                startActivity(fallback)
            } catch (_: Exception) {
                Toast.makeText(this, "Unable to launch $appName", Toast.LENGTH_SHORT).show()
            }
        }
    }

    // -------------------------------------------------------------
    // Multi-Layer Concentric Holographic HUD View
    // Replicating the Stitch Holographic HUD specification in Canvas
    // -------------------------------------------------------------
    inner class HudView(context: Context) : View(context) {

        private var rotOuter = 0f
        private var rotTicks = 0f
        private var rotMech = 0f
        private var rotData = 0f
        private var rotAperture = 0f
        private var wavePhase = 0f
        private var corePulse = 0f
        private var scannerY = 0f
        private var scannerDir = 1f
        private var isRunning = false

        // Pre-allocated Paints (Zero allocations in onDraw for 60/120 FPS performance)
        private val ringPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
        private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
        private val glowPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
        private val textHeaderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            textSize = 28f
            textAlign = Paint.Align.CENTER
            isFakeBoldText = true
        }
        private val telemetryPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            textSize = 20f
            textAlign = Paint.Align.LEFT
        }
        private val telemetryRightPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            textSize = 20f
            textAlign = Paint.Align.RIGHT
        }
        private val wavePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = 2.5f
        }

        private val arcBounds = RectF()
        private val coreBounds = RectF()
        private val wavePath = Path()
        private val timeFormat = SimpleDateFormat("HH:mm:ss.SS", Locale.US).apply {
            timeZone = TimeZone.getTimeZone("UTC")
        }

        fun startAnimation() {
            isRunning = true
            postInvalidateOnAnimation()
        }

        fun stopAnimation() {
            isRunning = false
        }

        override fun onTouchEvent(event: MotionEvent?): Boolean {
            if (event?.action == MotionEvent.ACTION_UP) {
                toggleVoiceListening()
                return true
            }
            return true
        }

        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)

            val w = width.toFloat()
            val h = height.toFloat()
            if (w <= 0f || h <= 0f) return

            // Dynamic color palette based on Night Mode
            val mainColor = if (isNightMode) Color.parseColor("#FF1744") else Color.parseColor("#00F3FF")
            val glowColor = if (isNightMode) Color.parseColor("#33FF1744") else Color.parseColor("#2600F3FF")
            val dimColor = if (isNightMode) Color.parseColor("#80FF1744") else Color.parseColor("#8000F3FF")
            val textColor = if (isNightMode) Color.parseColor("#FFD9DF") else Color.parseColor("#D9F6FF")

            canvas.drawColor(Color.parseColor("#01060B"))

            val cx = (w / 2f) + tiltX
            val cy = (h / 2f) + tiltY
            val baseRadius = min(w, h) * 0.40f

            // 1. Ambient Center Glow
            glowPaint.color = glowColor
            canvas.drawCircle(cx, cy, baseRadius * 1.15f, glowPaint)

            // 2. LAYER 1: OUTER CALIBRATION RING (Rotates CW)
            ringPaint.color = mainColor
            ringPaint.strokeWidth = 2.0f
            canvas.drawCircle(cx, cy, baseRadius, ringPaint)
            ringPaint.strokeWidth = 1.0f
            ringPaint.color = dimColor
            canvas.drawCircle(cx, cy, baseRadius * 0.98f, ringPaint)

            // Outer Tick Blocks
            ringPaint.strokeWidth = 2.5f
            ringPaint.color = mainColor
            for (i in 0 until 8) {
                val rad = Math.toRadians((rotOuter + (i * 45f)).toDouble())
                val r1 = baseRadius - 10f
                val r2 = baseRadius + 10f
                canvas.drawLine(
                    cx + (r1 * cos(rad)).toFloat(), cy + (r1 * sin(rad)).toFloat(),
                    cx + (r2 * cos(rad)).toFloat(), cy + (r2 * sin(rad)).toFloat(),
                    ringPaint
                )
            }

            // 3. LAYER 2: RADIAL GRADUATION TICKS (Rotates CCW)
            ringPaint.strokeWidth = 1.2f
            ringPaint.color = dimColor
            val rTick = baseRadius * 0.91f
            for (i in 0 until 48) {
                val rad = Math.toRadians((rotTicks + (i * 7.5f)).toDouble())
                val len = if (i % 6 == 0) 12f else 6f
                canvas.drawLine(
                    cx + (rTick * cos(rad)).toFloat(), cy + (rTick * sin(rad)).toFloat(),
                    cx + ((rTick - len) * cos(rad)).toFloat(), cy + ((rTick - len) * sin(rad)).toFloat(),
                    ringPaint
                )
            }

            // 4. LAYER 3: MECHANICAL SEGMENTED GEAR ARCS (Rotates CW)
            val rMech = baseRadius * 0.80f
            arcBounds.set(cx - rMech, cy - rMech, cx + rMech, cy + rMech)
            ringPaint.strokeWidth = 5.0f
            ringPaint.color = mainColor
            for (i in 0 until 4) {
                val start = rotMech + (i * 90f)
                canvas.drawArc(arcBounds, start, 35f, false, ringPaint)
            }

            // Radial Node Pins
            fillPaint.color = mainColor
            ringPaint.strokeWidth = 1.5f
            for (i in 0 until 4) {
                val rad = Math.toRadians((rotMech + (i * 90f) + 17f).toDouble())
                val px = cx + (rMech * cos(rad)).toFloat()
                val py = cy + (rMech * sin(rad)).toFloat()
                canvas.drawCircle(px, py, 4f, fillPaint)
            }

            // 5. LAYER 4: ENCODED DATA RING & HEX NODES (Rotates CCW)
            val rData = baseRadius * 0.68f
            arcBounds.set(cx - rData, cy - rData, cx + rData, cy + rData)
            ringPaint.strokeWidth = 2.0f
            ringPaint.color = dimColor
            for (i in 0 until 6) {
                val start = rotData + (i * 60f)
                canvas.drawArc(arcBounds, start, 40f, false, ringPaint)
            }

            // 6. LAYER 5: INNER APERTURE BLADES (Rotates CCW)
            val rAperture = baseRadius * 0.44f
            arcBounds.set(cx - rAperture, cy - rAperture, cx + rAperture, cy + rAperture)
            ringPaint.strokeWidth = 3.5f
            ringPaint.color = mainColor
            for (i in 0 until 4) {
                val start = rotAperture + (i * 90f)
                canvas.drawArc(arcBounds, start, 50f, false, ringPaint)
            }

            // 7. LAYER 6: PRECISION TARGETING RETICLE
            val rTarget = baseRadius * 0.28f
            ringPaint.strokeWidth = 1.5f
            ringPaint.color = mainColor
            canvas.drawCircle(cx, cy, rTarget, ringPaint)
            for (i in 0 until 4) {
                val rad = Math.toRadians((i * 90f).toDouble())
                val p1x = cx + ((rTarget * 0.55f) * cos(rad)).toFloat()
                val p1y = cy + ((rTarget * 0.55f) * sin(rad)).toFloat()
                val p2x = cx + ((rTarget * 0.95f) * cos(rad)).toFloat()
                val p2y = cy + ((rTarget * 0.95f) * sin(rad)).toFloat()
                canvas.drawLine(p1x, p1y, p2x, p2y, ringPaint)
            }

            // 8. LAYER 7: CENTRAL DYNAMIC RADIAL AUDIO WAVEFORM
            val waveBase = baseRadius * 0.17f
            val amplitude = when (currentState) {
                "LISTENING" -> 8f + (sin(wavePhase * 3f) * 3f)
                "PROCESSING" -> 6f + (cos(wavePhase * 5f) * 2f)
                "SPEAKING" -> 10f + (sin(wavePhase * 4.5f) * 4f)
                else -> 2.5f
            }

            wavePath.reset()
            val points = 36
            for (i in 0..points) {
                val theta = (i.toFloat() / points) * (Math.PI * 2)
                val offset = sin((theta * 8) + wavePhase) * amplitude
                val r = waveBase + offset.toFloat()
                val wx = cx + (r * cos(theta)).toFloat()
                val wy = cy + (r * sin(theta)).toFloat()
                if (i == 0) wavePath.moveTo(wx, wy) else wavePath.lineTo(wx, wy)
            }
            wavePath.close()
            wavePaint.color = mainColor
            canvas.drawPath(wavePath, wavePaint)

            // 9. LAYER 8: CENTRAL PULSATING ENERGY CORE
            val pulse = 1f + (0.12f * sin(corePulse))
            val rCore = baseRadius * 0.08f * pulse
            fillPaint.color = mainColor
            canvas.drawCircle(cx, cy, rCore, fillPaint)
            fillPaint.color = Color.WHITE
            canvas.drawCircle(cx, cy, 5f, fillPaint)

            // Scanner Sweep Beam
            if (isScanning) {
                scannerY += 5f * scannerDir
                if (scannerY > h) scannerDir = -1f
                else if (scannerY < 0) scannerDir = 1f
                ringPaint.strokeWidth = 2f
                ringPaint.color = mainColor
                canvas.drawLine(0f, scannerY, w, scannerY, ringPaint)
            }

            // 10. HUD TELEMETRY CORNERS (Matching Stitch Specification)
            telemetryPaint.color = textColor
            telemetryRightPaint.color = textColor

            // Top-Left
            canvas.drawText("JARVIS // MK-VII [ONLINE]", 35f, 60f, telemetryPaint)
            telemetryPaint.color = dimColor
            canvas.drawText("SYS_LOC: LOCAL_NODE // SECURE", 35f, 90f, telemetryPaint)
            canvas.drawText("CORE_SYNC: 99.98% [NOMINAL]", 35f, 120f, telemetryPaint)

            // Top-Right
            telemetryRightPaint.color = textColor
            canvas.drawText(timeFormat.format(Date()) + " UTC", w - 35f, 60f, telemetryRightPaint)
            telemetryRightPaint.color = dimColor
            canvas.drawText("DIAGNOSTIC_FRAME: 60.0 FPS", w - 35f, 90f, telemetryRightPaint)
            canvas.drawText("BANDWIDTH: 412.8 TB/S", w - 35f, 120f, telemetryRightPaint)

            // Bottom-Left
            canvas.drawText("STATE: $currentState", 35f, h - 140f, telemetryPaint)
            canvas.drawText("GYRO: (${tiltX.toInt()}, ${tiltY.toInt()})", 35f, h - 110f, telemetryPaint)

            // Bottom-Right
            val chargeInfo = if (isCharging) " [CHARGING]" else ""
            canvas.drawText("SYS.BATTERY: $batteryLevel%$chargeInfo", w - 35f, h - 140f, telemetryRightPaint)
            canvas.drawText("MODE: " + if (isNightMode) "RED (TACTICAL)" else "CYAN (NOMINAL)", w - 35f, h - 110f, telemetryRightPaint)

            // Bottom Center Status Console
            textHeaderPaint.color = mainColor
            canvas.drawText(speechStatusText, w / 2f, h - 70f, textHeaderPaint)
            telemetryPaint.textAlign = Paint.Align.CENTER
            telemetryPaint.color = textColor
            canvas.drawText(transcriptText, w / 2f, h - 35f, telemetryPaint)
            telemetryPaint.textAlign = Paint.Align.LEFT

            // Update rotation phases
            if (isRunning) {
                val speedMult = when (currentState) {
                    "LISTENING" -> 2.0f
                    "PROCESSING", "EXECUTING" -> 3.2f
                    else -> 1.0f
                }
                rotOuter = (rotOuter + 0.35f * speedMult) % 360f
                rotTicks = (rotTicks - 0.50f * speedMult) % 360f
                rotMech = (rotMech + 0.85f * speedMult) % 360f
                rotData = (rotData - 1.10f * speedMult) % 360f
                rotAperture = (rotAperture - 2.00f * speedMult) % 360f
                wavePhase += 0.08f * speedMult
                corePulse += 0.05f
                postInvalidateOnAnimation()
            }
        }
    }
}
