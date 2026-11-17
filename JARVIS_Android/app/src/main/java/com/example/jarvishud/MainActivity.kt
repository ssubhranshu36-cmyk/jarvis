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
import java.util.Locale
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

class MainActivity : AppCompatActivity(), SensorEventListener {

    private lateinit var hudView: HudView
    private var sensorManager: SensorManager? = null
    private var gyroscopeSensor: Sensor? = null
    private var speechRecognizer: SpeechRecognizer? = null
    private var isListening = false
    private val mainHandler = Handler(Looper.getMainLooper())

    // HUD Telemetry State
    var batteryLevel: Int = 100
    var isCharging: Boolean = false
    var isNightMode: Boolean = false
    var isScanning: Boolean = true
    var speechStatusText: String = "JARVIS CORE ONLINE // TAP TO SPEAK"

    // Parallax sensor offsets with smoothing
    var tiltX: Float = 0f
    var tiltY: Float = 0f
    private val filterAlpha = 0.15f

    // Microphone permission request launcher (Activity Result API)
    private val requestAudioPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { isGranted: Boolean ->
        if (isGranted) {
            initSpeechRecognizer()
            startListening()
        } else {
            speechStatusText = "MIC PERMISSION DENIED // VOICE INACTIVE"
            hudView.postInvalidate()
            Toast.makeText(this, "Microphone permission required for voice commands", Toast.LENGTH_SHORT).show()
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

        // Set full-screen immersive flags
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

        // Setup Sensors
        sensorManager = getSystemService(Context.SENSOR_SERVICE) as? SensorManager
        gyroscopeSensor = sensorManager?.getDefaultSensor(Sensor.TYPE_GYROSCOPE)
            ?: sensorManager?.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)

        // Check & request audio permission
        checkAndRequestAudioPermission()
    }

    override fun onResume() {
        super.onResume()
        hudView.startAnimation()

        // Register Gyroscope
        gyroscopeSensor?.let { sensor ->
            sensorManager?.registerListener(this, sensor, SensorManager.SENSOR_DELAY_GAME)
        }

        // Register Battery Monitor (Android 14+ export flag compliant)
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
        } catch (_: Exception) {
            // Receiver already unregistered
        }
        stopListening()
    }

    override fun onDestroy() {
        super.onDestroy()
        speechRecognizer?.destroy()
        speechRecognizer = null
    }

    // -------------------------------------------------------------
    // Sensor Handling (Parallax HUD Movement)
    // -------------------------------------------------------------
    override fun onSensorChanged(event: SensorEvent?) {
        event?.let {
            if (it.sensor.type == Sensor.TYPE_GYROSCOPE) {
                // Gyroscope angular rate in rad/s: filter and accumulate
                val targetX = -it.values[1] * 25f
                val targetY = -it.values[0] * 25f
                tiltX += (targetX - tiltX) * filterAlpha
                tiltY += (targetY - tiltY) * filterAlpha
                // Clamp within reasonable parallax range
                tiltX = tiltX.coerceIn(-50f, 50f)
                tiltY = tiltY.coerceIn(-50f, 50f)
            } else if (it.sensor.type == Sensor.TYPE_ROTATION_VECTOR) {
                val targetX = -it.values[1] * 40f
                val targetY = -it.values[0] * 40f
                tiltX += (targetX - tiltX) * filterAlpha
                tiltY += (targetY - tiltY) * filterAlpha
                tiltX = tiltX.coerceIn(-50f, 50f)
                tiltY = tiltY.coerceIn(-50f, 50f)
            }
        }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}

    // -------------------------------------------------------------
    // Speech Recognition & Voice Commands
    // -------------------------------------------------------------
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
            speechStatusText = "SPEECH RECOGNITION NOT AVAILABLE"
            hudView.postInvalidate()
            return
        }

        speechRecognizer?.destroy()
        speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this).apply {
            setRecognitionListener(object : RecognitionListener {
                override fun onReadyForSpeech(params: Bundle?) {
                    isListening = true
                    speechStatusText = "JARVIS LISTENING..."
                    hudView.postInvalidate()
                }

                override fun onBeginningOfSpeech() {
                    speechStatusText = "RECEIVING AUDIO TRANSMISSION..."
                    hudView.postInvalidate()
                }

                override fun onRmsChanged(rmsdB: Float) {}
                override fun onBufferReceived(buffer: ByteArray?) {}
                override fun onEndOfSpeech() {
                    isListening = false
                    speechStatusText = "PROCESSING COMMAND..."
                    hudView.postInvalidate()
                }

                override fun onError(error: Int) {
                    isListening = false
                    speechStatusText = "COMMAND TIMEOUT // TAP TO RETRY"
                    hudView.postInvalidate()
                }

                override fun onResults(results: Bundle?) {
                    isListening = false
                    val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    if (!matches.isNullOrEmpty()) {
                        val command = matches[0].lowercase(Locale.getDefault())
                        executeVoiceCommand(command)
                    } else {
                        speechStatusText = "NO COMMAND DETECTED"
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
                putExtra(RecognizerIntent.EXTRA_PROMPT, "JARVIS is listening...")
            }
            speechRecognizer?.startListening(intent)
        } catch (_: Exception) {
            speechStatusText = "FAILED TO START LISTENER"
            hudView.postInvalidate()
        }
    }

    fun stopListening() {
        try {
            speechRecognizer?.stopListening()
        } catch (_: Exception) {}
        isListening = false
    }

    fun toggleVoiceListening() {
        if (isListening) {
            stopListening()
            speechStatusText = "JARVIS STANDBY // TAP TO SPEAK"
            hudView.postInvalidate()
        } else {
            startListening()
        }
    }

    // -------------------------------------------------------------
    // Command Dispatcher (Guarded Implicit Intents)
    // -------------------------------------------------------------
    private fun executeVoiceCommand(command: String) {
        speechStatusText = "EXECUTING: ${command.uppercase(Locale.getDefault())}"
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
                safeLaunchIntent(searchIntent, "Google Search")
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
                speechStatusText = if (isScanning) "SCANNER ACTIVE" else "SCANNER OFFLINE"
                hudView.postInvalidate()
            }
            else -> {
                speechStatusText = "COMMAND UNRECOGNIZED: \"${command.take(20)}\""
                hudView.postInvalidate()
            }
        }

        // Return to standby text after 4 seconds
        mainHandler.postDelayed({
            if (!isListening) {
                speechStatusText = "JARVIS CORE ONLINE // TAP TO SPEAK"
                hudView.postInvalidate()
            }
        }, 4000)
    }

    private fun safeLaunchIntent(intent: Intent, appName: String) {
        try {
            startActivity(intent)
        } catch (e: Exception) {
            Toast.makeText(this, "Unable to open $appName", Toast.LENGTH_SHORT).show()
        }
    }

    private fun safeLaunchIntentWithFallback(primary: Intent, fallback: Intent, appName: String) {
        try {
            startActivity(primary)
        } catch (_: Exception) {
            try {
                startActivity(fallback)
            } catch (e: Exception) {
                Toast.makeText(this, "Unable to launch $appName", Toast.LENGTH_SHORT).show()
            }
        }
    }

    // -------------------------------------------------------------
    // Optimized Custom Canvas HUD View (Zero Allocations in onDraw)
    // -------------------------------------------------------------
    inner class HudView(context: Context) : View(context) {

        private var rotationAngle = 0f
        private var scannerY = 0f
        private var scannerDirection = 1f
        private var isRunning = false

        // Pre-allocated Paints (Prevent GC jank during 60/120 FPS animation)
        private val primaryPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = 3f
        }
        private val thickRingPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = 6f
        }
        private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.FILL
        }
        private val glowPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.FILL
        }
        private val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            textSize = 32f
            textAlign = Paint.Align.CENTER
            isFakeBoldText = true
        }
        private val smallTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            textSize = 22f
            textAlign = Paint.Align.LEFT
        }
        private val scannerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = 2f
        }

        // Pre-allocated Geometry Objects
        private val arcBounds = RectF()
        private val coreBounds = RectF()
        private val crosshairPath = Path()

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

            val width = width.toFloat()
            val height = height.toFloat()
            if (width <= 0 || height <= 0) return

            // Dynamic color selection based on Night Mode
            val mainColor = if (isNightMode) Color.parseColor("#FF1744") else Color.parseColor("#00E5FF")
            val glowColor = if (isNightMode) Color.parseColor("#33FF1744") else Color.parseColor("#3300E5FF")
            val textColor = if (isNightMode) Color.parseColor("#FFD9DF") else Color.parseColor("#D9F6FF")

            primaryPaint.color = mainColor
            thickRingPaint.color = mainColor
            fillPaint.color = mainColor
            glowPaint.color = glowColor
            textPaint.color = textColor
            smallTextPaint.color = textColor
            scannerPaint.color = mainColor

            // Parallax offset applied to center
            val centerX = (width / 2f) + tiltX
            val centerY = (height / 2f) + tiltY
            val baseRadius = min(width, height) * 0.32f

            // 1. Draw Outer Glowing Aura
            canvas.drawCircle(centerX, centerY, baseRadius + 30f, glowPaint)

            // 2. Draw Concentric Structural Rings
            primaryPaint.strokeWidth = 2f
            canvas.drawCircle(centerX, centerY, baseRadius, primaryPaint)
            canvas.drawCircle(centerX, centerY, baseRadius * 0.82f, primaryPaint)
            canvas.drawCircle(centerX, centerY, baseRadius * 0.65f, primaryPaint)

            // 3. Draw Rotating Segmented Arc Rings
            arcBounds.set(
                centerX - baseRadius * 0.82f,
                centerY - baseRadius * 0.82f,
                centerX + baseRadius * 0.82f,
                centerY + baseRadius * 0.82f
            )
            thickRingPaint.strokeWidth = 5f
            for (i in 0 until 4) {
                val startAngle = rotationAngle + (i * 90f)
                canvas.drawArc(arcBounds, startAngle, 45f, false, thickRingPaint)
            }

            // 4. Counter-Rotating Inner Ticks
            val innerRadius = baseRadius * 0.65f
            for (i in 0 until 12) {
                val rad = Math.toRadians((-rotationAngle * 0.8f + (i * 30f)).toDouble())
                val x1 = centerX + (innerRadius * cos(rad)).toFloat()
                val y1 = centerY + (innerRadius * sin(rad)).toFloat()
                val x2 = centerX + ((innerRadius - 12f) * cos(rad)).toFloat()
                val y2 = centerY + ((innerRadius - 12f) * sin(rad)).toFloat()
                canvas.drawLine(x1, y1, x2, y2, primaryPaint)
            }

            // 5. Crosshair Core Lines
            crosshairPath.reset()
            crosshairPath.moveTo(centerX - baseRadius * 0.35f, centerY)
            crosshairPath.lineTo(centerX + baseRadius * 0.35f, centerY)
            crosshairPath.moveTo(centerX, centerY - baseRadius * 0.35f)
            crosshairPath.lineTo(centerX, centerY + baseRadius * 0.35f)
            canvas.drawPath(crosshairPath, primaryPaint)

            // 6. Central Arc Reactor Core
            coreBounds.set(centerX - 16f, centerY - 16f, centerX + 16f, centerY + 16f)
            canvas.drawOval(coreBounds, fillPaint)

            // 7. Scanner Sweep Beam
            if (isScanning) {
                scannerY += 4f * scannerDirection
                if (scannerY > height) scannerDirection = -1f
                else if (scannerY < 0) scannerDirection = 1f
                canvas.drawLine(0f, scannerY, width, scannerY, scannerPaint)
            }

            // 8. HUD Telemetry Overlays
            canvas.drawText("J.A.R.V.I.S // MARK VII", centerX, centerY + baseRadius + 75f, textPaint)
            canvas.drawText(speechStatusText, centerX, height - 70f, textPaint)

            // Top Status Panel
            val chargeText = if (isCharging) " [CHARGING]" else ""
            canvas.drawText("SYS.BATTERY: $batteryLevel%$chargeText", 40f, 70f, smallTextPaint)
            canvas.drawText("GYRO.PARALLAX: (${tiltX.toInt()}, ${tiltY.toInt()})", 40f, 105f, smallTextPaint)
            val modeText = if (isNightMode) "PROTOCOL: RED (TACTICAL)" else "PROTOCOL: CYAN (NORMAL)"
            canvas.drawText("HUD.MODE: $modeText", 40f, 140f, smallTextPaint)

            // Animation tick
            if (isRunning) {
                rotationAngle = (rotationAngle + 1.5f) % 360f
                postInvalidateOnAnimation()
            }
        }
    }
}
