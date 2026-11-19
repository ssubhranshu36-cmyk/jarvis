package com.jarvis.desktop.ui.components

import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.pointerInput
import com.jarvis.desktop.model.HudState
import com.jarvis.desktop.ui.theme.JarvisColors
import kotlinx.coroutines.delay
import kotlin.math.*
import kotlin.random.Random

data class Particle(
    var x: Float,
    var y: Float,
    var radius: Float,
    var vx: Float,
    var vy: Float,
    var alpha: Float
)

@Composable
fun HolographicHudCanvas(
    hudState: HudState,
    nightMode: Boolean = false,
    onCoreClick: () -> Unit = {},
    modifier: Modifier = Modifier
) {
    val primaryColor = if (nightMode) JarvisColors.RedPrimary else JarvisColors.CyanPrimary
    val brightColor = if (nightMode) JarvisColors.RedBright else JarvisColors.CyanBright
    val dimColor = if (nightMode) JarvisColors.RedDim else JarvisColors.CyanDim
    val glowColor = if (nightMode) JarvisColors.RedGlow else JarvisColors.CyanGlow

    // Particle field
    val particles = remember {
        List(55) {
            Particle(
                x = Random.nextFloat() * 1920f,
                y = Random.nextFloat() * 1080f,
                radius = Random.nextFloat() * 2f + 0.8f,
                vx = (Random.nextFloat() - 0.5f) * 0.6f,
                vy = (Random.nextFloat() - 0.5f) * 0.6f,
                alpha = Random.nextFloat() * 0.6f + 0.2f
            )
        }
    }

    // Interactive mouse parallax
    var mouseOffset by remember { mutableStateOf(Offset.Zero) }
    var targetOffset by remember { mutableStateOf(Offset.Zero) }

    // State speed factor
    val speedMult = when (hudState) {
        HudState.IDLE -> 1.0f
        HudState.LISTENING -> 2.2f
        HudState.PROCESSING -> 3.5f
        HudState.SPEAKING -> 2.8f
        HudState.EXECUTING -> 3.2f
        HudState.SUCCESS -> 1.6f
    }

    // Animation Time
    var frameTime by remember { mutableStateOf(0f) }
    LaunchedEffect(Unit) {
        while (true) {
            withFrameMillis { ms ->
                frameTime = ms / 1000f
            }
        }
    }

    // Smooth mouse parallax interpolation
    LaunchedEffect(targetOffset) {
        mouseOffset = Offset(
            mouseOffset.x + (targetOffset.x - mouseOffset.x) * 0.12f,
            mouseOffset.y + (targetOffset.y - mouseOffset.y) * 0.12f
        )
    }

    Canvas(
        modifier = modifier
            .fillMaxSize()
            .pointerInput(Unit) {
                detectTapGestures { offset ->
                    val cx = size.width / 2f + mouseOffset.x
                    val cy = size.height / 2f + mouseOffset.y
                    val dist = hypot(offset.x - cx, offset.y - cy)
                    if (dist < 75f) {
                        onCoreClick()
                    }
                }
            }
            .pointerInput(Unit) {
                awaitPointerEventScope {
                    while (true) {
                        val event = awaitPointerEvent()
                        if (event.type == PointerEventType.Move) {
                            val pos = event.changes.first().position
                            val normX = (pos.x - size.width / 2f) / (size.width / 2f)
                            val normY = (pos.y - size.height / 2f) / (size.height / 2f)
                            targetOffset = Offset(normX * 22f, normY * 18f)
                        }
                    }
                }
            }
    ) {
        val w = size.width
        val h = size.height
        val cx = w / 2f + mouseOffset.x
        val cy = h / 2f + mouseOffset.y
        val minDim = min(w, h)
        val baseScale = (minDim / 760f).coerceIn(0.65f, 1.4f)

        // 1. Ambient Background Glow
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(glowColor, Color.Transparent),
                center = Offset(cx, cy),
                radius = 360f * baseScale
            ),
            radius = 360f * baseScale,
            center = Offset(cx, cy)
        )

        // 2. Draw Floating Particles
        for (p in particles) {
            p.x = (p.x + p.vx + w) % w
            p.y = (p.y + p.vy + h) % h
            drawCircle(
                color = primaryColor.copy(alpha = p.alpha * 0.7f),
                radius = p.radius * baseScale,
                center = Offset(p.x, p.y)
            )
        }

        // Rotations modulated by time & speed
        val rotOuter = (frameTime * 15f * speedMult) % 360f
        val rotTicks = (-frameTime * 24f * speedMult) % 360f
        val rotMech = (frameTime * 36f * speedMult) % 360f
        val rotData = (-frameTime * 48f * speedMult) % 360f
        val rotAperture = (-frameTime * 95f * speedMult) % 360f
        val rotTargeting = (frameTime * 20f * speedMult) % 360f

        val wavePhase = frameTime * 4.5f * speedMult
        val corePulse = (sin(frameTime * 3f) + 1f) / 2f

        // Layer 1: Outer Compass Rim (r ~ 270)
        val r1 = 270f * baseScale
        rotate(rotOuter, pivot = Offset(cx, cy)) {
            drawCircle(
                color = dimColor.copy(alpha = 0.45f),
                radius = r1,
                center = Offset(cx, cy),
                style = Stroke(width = 1.5f)
            )
            // Compass Ticks
            for (i in 0 until 36) {
                val angleRad = Math.toRadians(i * 10.0)
                val isMajor = i % 9 == 0
                val tickLen = if (isMajor) 12f * baseScale else 5f * baseScale
                val startX = cx + (r1 - tickLen) * cos(angleRad).toFloat()
                val startY = cy + (r1 - tickLen) * sin(angleRad).toFloat()
                val endX = cx + r1 * cos(angleRad).toFloat()
                val endY = cy + r1 * sin(angleRad).toFloat()
                drawLine(
                    color = if (isMajor) brightColor else primaryColor.copy(alpha = 0.5f),
                    start = Offset(startX, startY),
                    end = Offset(endX, endY),
                    strokeWidth = if (isMajor) 2f else 1f
                )
            }
        }

        // Layer 2: Segmented Dotted Calibration Ring (r ~ 240)
        val r2 = 240f * baseScale
        rotate(rotTicks, pivot = Offset(cx, cy)) {
            for (i in 0 until 60) {
                if (i % 2 == 0) continue
                val angleRad = Math.toRadians(i * 6.0)
                val dotX = cx + r2 * cos(angleRad).toFloat()
                val dotY = cy + r2 * sin(angleRad).toFloat()
                drawCircle(
                    color = primaryColor.copy(alpha = 0.6f),
                    radius = 1.5f * baseScale,
                    center = Offset(dotX, dotY)
                )
            }
        }

        // Layer 3: Segmented Mechanical Flanges / Arcs (r ~ 205)
        val r3 = 205f * baseScale
        rotate(rotMech, pivot = Offset(cx, cy)) {
            val arcAngles = listOf(0f, 90f, 180f, 270f)
            for (startA in arcAngles) {
                drawArc(
                    color = primaryColor,
                    startAngle = startA + 8f,
                    sweepAngle = 74f,
                    useCenter = false,
                    topLeft = Offset(cx - r3, cy - r3),
                    size = Size(r3 * 2, r3 * 2),
                    style = Stroke(width = 3.5f * baseScale, cap = StrokeCap.Round)
                )
            }
        }

        // Layer 4: Data Matrix Concentric Rings (r ~ 170)
        val r4 = 170f * baseScale
        rotate(rotData, pivot = Offset(cx, cy)) {
            drawCircle(
                color = dimColor.copy(alpha = 0.35f),
                radius = r4,
                center = Offset(cx, cy),
                style = Stroke(width = 1f)
            )
            drawCircle(
                color = dimColor.copy(alpha = 0.2f),
                radius = r4 - 12f * baseScale,
                center = Offset(cx, cy),
                style = Stroke(width = 1f)
            )
            for (i in 0 until 12) {
                val a = Math.toRadians(i * 30.0)
                val sx = cx + (r4 - 12f * baseScale) * cos(a).toFloat()
                val sy = cy + (r4 - 12f * baseScale) * sin(a).toFloat()
                val ex = cx + r4 * cos(a).toFloat()
                val ey = cy + r4 * sin(a).toFloat()
                drawLine(
                    color = primaryColor.copy(alpha = 0.6f),
                    start = Offset(sx, sy),
                    end = Offset(ex, ey),
                    strokeWidth = 1.2f
                )
            }
        }

        // Layer 5: Dynamic 64-Bar Radial Waveform Matrix (r ~ 130 to 160)
        val rWaveBase = 132f * baseScale
        val waveAmplitude = when (hudState) {
            HudState.LISTENING -> 28f * baseScale
            HudState.PROCESSING -> 36f * baseScale
            HudState.SPEAKING -> 32f * baseScale
            HudState.EXECUTING -> 24f * baseScale
            HudState.SUCCESS -> 20f * baseScale
            HudState.IDLE -> 12f * baseScale
        }

        for (i in 0 until 64) {
            val angle = (i * 360f / 64f)
            val rad = Math.toRadians(angle.toDouble())
            val mod = (sin(wavePhase + i * 0.45f) * cos(i * 0.25f) + 1f) / 2f
            val barLen = 4f * baseScale + mod * waveAmplitude
            val sx = cx + rWaveBase * cos(rad).toFloat()
            val sy = cy + rWaveBase * sin(rad).toFloat()
            val ex = cx + (rWaveBase + barLen) * cos(rad).toFloat()
            val ey = cy + (rWaveBase + barLen) * sin(rad).toFloat()

            val barColor = if (mod > 0.75f) brightColor else primaryColor.copy(alpha = 0.4f + mod * 0.5f)
            drawLine(
                color = barColor,
                start = Offset(sx, sy),
                end = Offset(ex, ey),
                strokeWidth = 2.2f * baseScale,
                cap = StrokeCap.Round
            )
        }

        // Layer 6: Intermediate Reticle & Crosshairs (r ~ 118)
        val r6 = 118f * baseScale
        drawCircle(
            color = dimColor.copy(alpha = 0.5f),
            radius = r6,
            center = Offset(cx, cy),
            style = Stroke(width = 1.2f)
        )
        // Crosshair ticks
        drawLine(primaryColor, Offset(cx - r6 - 8f, cy), Offset(cx - r6 + 8f, cy), 1.5f)
        drawLine(primaryColor, Offset(cx + r6 - 8f, cy), Offset(cx + r6 + 8f, cy), 1.5f)
        drawLine(primaryColor, Offset(cx, cy - r6 - 8f), Offset(cx, cy - r6 + 8f), 1.5f)
        drawLine(primaryColor, Offset(cx, cy + r6 - 8f), Offset(cx, cy + r6 + 8f), 1.5f)

        // Layer 7: Inner Aperture Iris Blades (r ~ 92)
        val r7 = 92f * baseScale
        rotate(rotAperture, pivot = Offset(cx, cy)) {
            val bladeCount = 6
            for (b in 0 until bladeCount) {
                val a1 = Math.toRadians(b * (360.0 / bladeCount))
                val a2 = Math.toRadians(b * (360.0 / bladeCount) + 38.0)
                val p1x = cx + r7 * cos(a1).toFloat()
                val p1y = cy + r7 * sin(a1).toFloat()
                val p2x = cx + (r7 * 0.72f) * cos(a2).toFloat()
                val p2y = cy + (r7 * 0.72f) * sin(a2).toFloat()
                drawLine(
                    color = primaryColor,
                    start = Offset(p1x, p1y),
                    end = Offset(p2x, p2y),
                    strokeWidth = 2f * baseScale
                )
            }
        }

        // Layer 8: Core Containment Ring (r ~ 68)
        val r8 = 68f * baseScale
        rotate(rotTargeting, pivot = Offset(cx, cy)) {
            drawArc(
                color = brightColor,
                startAngle = 15f,
                sweepAngle = 60f,
                useCenter = false,
                topLeft = Offset(cx - r8, cy - r8),
                size = Size(r8 * 2, r8 * 2),
                style = Stroke(width = 3f * baseScale)
            )
            drawArc(
                color = brightColor,
                startAngle = 135f,
                sweepAngle = 60f,
                useCenter = false,
                topLeft = Offset(cx - r8, cy - r8),
                size = Size(r8 * 2, r8 * 2),
                style = Stroke(width = 3f * baseScale)
            )
            drawArc(
                color = brightColor,
                startAngle = 255f,
                sweepAngle = 60f,
                useCenter = false,
                topLeft = Offset(cx - r8, cy - r8),
                size = Size(r8 * 2, r8 * 2),
                style = Stroke(width = 3f * baseScale)
            )
        }

        // Layer 9: Central Arc Reactor Core (r ~ 46)
        val rCore = (46f + corePulse * 6f) * baseScale
        // Pulsing glow
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(brightColor.copy(alpha = 0.85f), primaryColor.copy(alpha = 0.35f), Color.Transparent),
                center = Offset(cx, cy),
                radius = rCore * 1.5f
            ),
            radius = rCore * 1.5f,
            center = Offset(cx, cy)
        )
        // Core border ring
        drawCircle(
            color = brightColor,
            radius = rCore,
            center = Offset(cx, cy),
            style = Stroke(width = 2.5f * baseScale)
        )
        // Inner inverted triangle (Arc Reactor geometry)
        val triRadius = rCore * 0.65f
        val triPath = Path().apply {
            val a0 = Math.toRadians(-90.0)
            val a1 = Math.toRadians(30.0)
            val a2 = Math.toRadians(150.0)
            moveTo(cx + triRadius * cos(a0).toFloat(), cy + triRadius * sin(a0).toFloat())
            lineTo(cx + triRadius * cos(a1).toFloat(), cy + triRadius * sin(a1).toFloat())
            lineTo(cx + triRadius * cos(a2).toFloat(), cy + triRadius * sin(a2).toFloat())
            close()
        }
        drawPath(
            path = triPath,
            color = brightColor.copy(alpha = 0.5f),
            style = Stroke(width = 2f * baseScale)
        )

        // Center microdot
        drawCircle(
            color = brightColor,
            radius = 4f * baseScale,
            center = Offset(cx, cy)
        )

        // Telemetry Corner Tactical HUD Brackets
        drawHudCornerBrackets(w, h, primaryColor, baseScale)
    }
}

private fun DrawScope.drawHudCornerBrackets(w: Float, h: Float, color: Color, scale: Float) {
    val m = 24f * scale
    val len = 45f * scale
    val sw = 2f

    // Top-Left
    drawLine(color, Offset(m, m), Offset(m + len, m), sw)
    drawLine(color, Offset(m, m), Offset(m, m + len), sw)

    // Top-Right
    drawLine(color, Offset(w - m - len, m), Offset(w - m, m), sw)
    drawLine(color, Offset(w - m, m), Offset(w - m, m + len), sw)

    // Bottom-Left
    drawLine(color, Offset(m, h - m), Offset(m + len, h - m), sw)
    drawLine(color, Offset(m, h - m - len), Offset(m, h - m), sw)

    // Bottom-Right
    drawLine(color, Offset(w - m - len, h - m), Offset(w - m, h - m), sw)
    drawLine(color, Offset(w - m, h - m - len), Offset(w - m, h - m), sw)
}
