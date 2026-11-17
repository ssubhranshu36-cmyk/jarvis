import sys
import math
import random
from datetime import datetime

from PySide6.QtWidgets import (
    QApplication, QMainWindow, QWidget, QLabel, QPushButton,
    QVBoxLayout, QHBoxLayout, QFrame, QLineEdit, QSizePolicy
)
from PySide6.QtCore import Qt, QTimer, QPointF, QRectF
from PySide6.QtGui import (
    QPainter, QColor, QPen, QFont, QRadialGradient, QBrush, QPolygonF
)


class HolographicHudWidget(QWidget):
    """
    Iron Man J.A.R.V.I.S. MK-VII Holographic HUD Interface
    Procedurally rendered multi-layer concentric rotating geometry,
    live radial audio waveform, ambient particles, and technical telemetry.
    """
    def __init__(self, parent=None):
        super().__init__(parent)
        self.setMinimumSize(600, 600)
        self.setMouseTracking(True)

        # State Machine: IDLE, LISTENING, PROCESSING, SPEAKING, EXECUTING, SUCCESS
        self.current_state = "IDLE"
        self.state_message = "Say 'JARVIS', click the arc reactor microphone, or select a command below."

        # Animation Rotational Phases (degrees)
        self.rot_outer = 0.0        # Layer 1: CW slow
        self.rot_ticks = 0.0        # Layer 2: CCW slow
        self.rot_mech = 0.0         # Layer 3: CW mid
        self.rot_data = 0.0         # Layer 4: CCW mid
        self.rot_aperture = 0.0     # Layer 7: CCW fast
        self.rot_targeting = 0.0    # Layer 8: CW slow

        # Waveform & Pulsing Phase
        self.wave_phase = 0.0
        self.core_pulse_phase = 0.0

        # Parallax mouse tilt
        self.mouse_offset_x = 0.0
        self.mouse_offset_y = 0.0
        self.target_offset_x = 0.0
        self.target_offset_y = 0.0

        # Floating Ambient Particles
        self.particles = []
        for _ in range(55):
            self.particles.append({
                "x": random.uniform(0, 1200),
                "y": random.uniform(0, 800),
                "r": random.uniform(0.8, 2.2),
                "vx": random.uniform(-0.35, 0.35),
                "vy": random.uniform(-0.35, 0.35),
                "alpha": random.uniform(0.2, 0.75),
                "speed": random.uniform(0.02, 0.05)
            })

        # Master Animation Timer (~60 FPS)
        self.timer = QTimer(self)
        self.timer.timeout.connect(self.update_animation)
        self.timer.start(16)

    def set_state(self, new_state, message=None):
        self.current_state = new_state
        if message:
            self.state_message = message
        self.update()

    def update_animation(self):
        # Update Rotational Velocities modulated by state
        speed_mult = 1.0
        if self.current_state == "LISTENING":
            speed_mult = 2.2
        elif self.current_state in ("PROCESSING", "EXECUTING"):
            speed_mult = 3.5
        elif self.current_state == "SUCCESS":
            speed_mult = 1.8

        self.rot_outer = (self.rot_outer + 0.25 * speed_mult) % 360
        self.rot_ticks = (self.rot_ticks - 0.40 * speed_mult) % 360
        self.rot_mech = (self.rot_mech + 0.65 * speed_mult) % 360
        self.rot_data = (self.rot_data - 0.90 * speed_mult) % 360
        self.rot_aperture = (self.rot_aperture - 1.70 * speed_mult) % 360
        self.rot_targeting = (self.rot_targeting + 0.35 * speed_mult) % 360

        self.wave_phase += 0.07 * speed_mult
        self.core_pulse_phase += 0.04

        # Smooth mouse parallax interpolation
        self.mouse_offset_x += (self.target_offset_x - self.mouse_offset_x) * 0.1
        self.mouse_offset_y += (self.target_offset_y - self.mouse_offset_y) * 0.1

        # Particle Drift
        w = max(self.width(), 100)
        h = max(self.height(), 100)
        for p in self.particles:
            p["x"] = (p["x"] + p["vx"]) % w
            p["y"] = (p["y"] + p["vy"]) % h

        self.update()

    def mouseMoveEvent(self, event):
        cx = self.width() / 2.0
        cy = self.height() / 2.0
        self.target_offset_x = (event.position().x() - cx) * 0.025
        self.target_offset_y = (event.position().y() - cy) * 0.025

    def paintEvent(self, event):
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing)

        w = self.width()
        h = self.height()

        # 1. Background Fill with Radial Ambient Glow
        painter.fillRect(0, 0, w, h, QColor("#01060B"))

        bg_grad = QRadialGradient(w / 2.0, h / 2.0, min(w, h) * 0.7)
        bg_grad.setColorAt(0.0, QColor(3, 24, 38, 180))
        bg_grad.setColorAt(0.4, QColor(2, 13, 23, 140))
        bg_grad.setColorAt(0.8, QColor(1, 7, 13, 200))
        bg_grad.setColorAt(1.0, QColor(0, 3, 6, 255))
        painter.fillRect(0, 0, w, h, QBrush(bg_grad))

        # 2. Ambient Floating Cyan Particles
        for p in self.particles:
            alpha = int(max(0.1, min(0.85, p["alpha"] + math.sin(self.wave_phase * 2) * 0.15)) * 255)
            painter.setBrush(QColor(0, 243, 255, alpha))
            painter.setPen(Qt.PenStyle.NoPen)
            painter.drawEllipse(QPointF(p["x"], p["y"]), p["r"], p["r"])

        # Center Coordinates with Parallax
        cx = (w / 2.0) + self.mouse_offset_x
        cy = (h / 2.0) + self.mouse_offset_y
        base_radius = min(w, h) * 0.42

        # 3. Ambient Circular Backdrop Glow
        glow_grad = QRadialGradient(cx, cy, base_radius * 1.1)
        glow_grad.setColorAt(0.0, QColor(0, 243, 255, 30))
        glow_grad.setColorAt(0.7, QColor(0, 119, 153, 15))
        glow_grad.setColorAt(1.0, QColor(0, 0, 0, 0))
        painter.setBrush(QBrush(glow_grad))
        painter.setPen(Qt.PenStyle.NoPen)
        painter.drawEllipse(QPointF(cx, cy), base_radius * 1.1, base_radius * 1.1)

        # 4. LAYER 1: OUTER PERIMETER CALIBRATION RINGS
        painter.save()
        painter.translate(cx, cy)
        painter.rotate(self.rot_outer)

        pen_outer = QPen(QColor(0, 243, 255, 170), 1.8)
        pen_outer.setDashPattern([35, 15, 10, 15, 35, 20])
        painter.setPen(pen_outer)
        painter.setBrush(Qt.BrushStyle.NoBrush)
        painter.drawEllipse(QPointF(0, 0), base_radius, base_radius)

        pen_outer_sub = QPen(QColor(0, 243, 255, 90), 0.8)
        pen_outer_sub.setDashPattern([3, 5])
        painter.setPen(pen_outer_sub)
        painter.drawEllipse(QPointF(0, 0), base_radius * 0.98, base_radius * 0.98)

        # Cardinal tick blocks
        painter.setPen(QPen(QColor(0, 243, 255, 200), 2.0))
        for deg in [0, 90, 180, 270, 45, 135, 225, 315]:
            rad = math.radians(deg)
            r1 = base_radius - 8
            r2 = base_radius + 8
            painter.drawLine(QPointF(r1 * math.cos(rad), r1 * math.sin(rad)),
                             QPointF(r2 * math.cos(rad), r2 * math.sin(rad)))
        painter.restore()

        # 5. LAYER 2: RADIAL GRADUATION & DENSE TICKS (Counter-Rotating)
        painter.save()
        painter.translate(cx, cy)
        painter.rotate(self.rot_ticks)

        pen_ticks = QPen(QColor(0, 243, 255, 130), 1.2)
        painter.setPen(pen_ticks)
        r_tick = base_radius * 0.92
        for i in range(72):
            rad = math.radians(i * 5)
            tick_len = 7 if i % 6 == 0 else 3.5
            p1 = QPointF(r_tick * math.cos(rad), r_tick * math.sin(rad))
            p2 = QPointF((r_tick - tick_len) * math.cos(rad), (r_tick - tick_len) * math.sin(rad))
            painter.drawLine(p1, p2)

        pen_dash_ring = QPen(QColor(0, 221, 255, 160), 1.0)
        pen_dash_ring.setDashPattern([18, 6, 6, 6])
        painter.setPen(pen_dash_ring)
        painter.drawEllipse(QPointF(0, 0), base_radius * 0.88, base_radius * 0.88)
        painter.restore()

        # 6. LAYER 3: MECHANICAL SEGMENTED GEAR-LIKE ARCS (Rotating CW)
        painter.save()
        painter.translate(cx, cy)
        painter.rotate(self.rot_mech)

        r_mech = base_radius * 0.81
        pen_heavy = QPen(QColor(0, 243, 255, 90), 6.0)
        pen_heavy.setDashPattern([12, 6, 3, 4, 25, 8])
        painter.setPen(pen_heavy)
        painter.drawEllipse(QPointF(0, 0), r_mech, r_mech)

        pen_spoke = QPen(QColor(0, 243, 255, 180), 1.5)
        painter.setPen(pen_spoke)
        painter.setBrush(QColor(0, 243, 255, 230))
        for deg in [0, 90, 180, 270]:
            rad = math.radians(deg)
            p1 = QPointF((r_mech - 14) * math.cos(rad), (r_mech - 14) * math.sin(rad))
            p2 = QPointF((r_mech + 14) * math.cos(rad), (r_mech + 14) * math.sin(rad))
            painter.drawLine(p1, p2)
            painter.drawEllipse(p2, 2.5, 2.5)
        painter.restore()

        # 7. LAYER 4: FAST ENCODED DATA RING & HEX BRACKETS (Counter-Rotating)
        painter.save()
        painter.translate(cx, cy)
        painter.rotate(self.rot_data)

        r_data = base_radius * 0.70
        pen_data = QPen(QColor(0, 243, 255, 190), 2.0)
        pen_data.setDashPattern([40, 10, 15, 8, 8, 8])
        painter.setPen(pen_data)
        painter.setBrush(Qt.BrushStyle.NoBrush)
        painter.drawEllipse(QPointF(0, 0), r_data, r_data)

        # Hexagon Node Brackets
        painter.setPen(QPen(QColor(0, 243, 255, 210), 1.2))
        for deg in [0, 90, 180, 270]:
            painter.save()
            painter.rotate(deg)
            hx = r_data
            hy = 0
            poly = QPolygonF([
                QPointF(hx - 5, hy - 4),
                QPointF(hx + 5, hy - 4),
                QPointF(hx + 8, hy),
                QPointF(hx + 5, hy + 4),
                QPointF(hx - 5, hy + 4),
                QPointF(hx - 8, hy)
            ])
            painter.drawPolygon(poly)
            painter.restore()
        painter.restore()

        # 8. LAYER 5: CIRCUITRY BUS WITH TRAVELING ENERGY NODES
        painter.save()
        painter.translate(cx, cy)
        pen_circuit = QPen(QColor(0, 243, 255, 140), 1.2)
        painter.setPen(pen_circuit)
        painter.setBrush(QColor(0, 243, 255, 240))

        # Angled bus traces radiating outwards
        for deg in [45, 135, 225, 315]:
            painter.save()
            painter.rotate(deg)
            painter.drawLine(QPointF(base_radius * 0.50, 0), QPointF(base_radius * 0.58, 0))
            painter.drawLine(QPointF(base_radius * 0.58, 0), QPointF(base_radius * 0.65, 20))
            painter.drawLine(QPointF(base_radius * 0.65, 20), QPointF(base_radius * 0.74, 20))
            # Blinking Node LED
            blink_alpha = int(140 + 115 * math.sin(self.wave_phase * 4 + deg))
            painter.setBrush(QColor(0, 243, 255, blink_alpha))
            painter.drawEllipse(QPointF(base_radius * 0.74, 20), 2.8, 2.8)
            painter.restore()
        painter.restore()

        # 9. LAYER 6: INNER PRECISION COMPASS & APERTURE BLADES
        painter.save()
        painter.translate(cx, cy)
        painter.rotate(self.rot_aperture)

        r_aperture = base_radius * 0.42
        pen_aperture = QPen(QColor(0, 243, 255, 220), 3.5)
        pen_aperture.setDashPattern([16, 10])
        painter.setPen(pen_aperture)
        painter.drawEllipse(QPointF(0, 0), r_aperture, r_aperture)

        pen_thin = QPen(QColor(0, 213, 255, 150), 1.0)
        pen_thin.setDashPattern([4, 4])
        painter.setPen(pen_thin)
        painter.drawEllipse(QPointF(0, 0), r_aperture * 0.88, r_aperture * 0.88)
        painter.restore()

        # 10. LAYER 7: TARGETING RETICLE & CROSSHAIR NEEDLES
        painter.save()
        painter.translate(cx, cy)
        painter.rotate(self.rot_targeting)

        r_target = base_radius * 0.28
        pen_target = QPen(QColor(0, 243, 255, 200), 1.5)
        pen_target.setDashPattern([25, 8, 8, 8])
        painter.setPen(pen_target)
        painter.drawEllipse(QPointF(0, 0), r_target, r_target)

        # Crosshair needles
        painter.setPen(QPen(QColor(0, 243, 255, 190), 1.2))
        for deg in [0, 90, 180, 270]:
            rad = math.radians(deg)
            p1 = QPointF(r_target * 0.55 * math.cos(rad), r_target * 0.55 * math.sin(rad))
            p2 = QPointF(r_target * 0.90 * math.cos(rad), r_target * 0.90 * math.sin(rad))
            painter.drawLine(p1, p2)
        painter.restore()

        # 11. LAYER 8: RADIAL AUDIO WAVEFORM (Dynamic Speech Engine Reaction)
        painter.save()
        painter.translate(cx, cy)

        wave_base = base_radius * 0.18
        amplitude = 2.5
        if self.current_state == "LISTENING":
            amplitude = 8.0 + math.sin(self.wave_phase * 3) * 3.5
        elif self.current_state == "PROCESSING":
            amplitude = 5.5 + math.cos(self.wave_phase * 5) * 2.5
        elif self.current_state == "SPEAKING":
            amplitude = 10.5 + math.sin(self.wave_phase * 4.5) * 5.0
        elif self.current_state in ("EXECUTING", "SUCCESS"):
            amplitude = 6.5

        points = 64
        wave_pts = []
        for i in range(points + 1):
            theta = (i / points) * math.pi * 2
            offset = math.sin(theta * 8 + self.wave_phase) * amplitude
            r = wave_base + offset
            wave_pts.append(QPointF(r * math.cos(theta), r * math.sin(theta)))

        pen_wave = QPen(QColor(0, 243, 255, 230), 1.8)
        painter.setPen(pen_wave)
        for i in range(len(wave_pts) - 1):
            painter.drawLine(wave_pts[i], wave_pts[i + 1])

        # Counter Wave when active
        if self.current_state in ("LISTENING", "SPEAKING"):
            pen_counter = QPen(QColor(0, 243, 255, 140), 1.2)
            painter.setPen(pen_counter)
            counter_pts = []
            for i in range(points + 1):
                theta = (i / points) * math.pi * 2
                offset = math.cos(theta * 10 - self.wave_phase * 1.5) * (amplitude * 0.6)
                r = (wave_base - 10) + offset
                counter_pts.append(QPointF(r * math.cos(theta), r * math.sin(theta)))
            for i in range(len(counter_pts) - 1):
                painter.drawLine(counter_pts[i], counter_pts[i + 1])

        # 12. CENTRAL ARC REACTOR PULSING CORE
        pulse_scale = 1.0 + 0.10 * math.sin(self.core_pulse_phase)
        r_core = base_radius * 0.08 * pulse_scale

        core_grad = QRadialGradient(0, 0, r_core)
        core_grad.setColorAt(0.0, QColor(255, 255, 255, 255))
        core_grad.setColorAt(0.35, QColor(0, 243, 255, 240))
        core_grad.setColorAt(0.70, QColor(0, 119, 153, 140))
        core_grad.setColorAt(1.0, QColor(2, 20, 34, 0))
        painter.setBrush(QBrush(core_grad))
        painter.setPen(Qt.PenStyle.NoPen)
        painter.drawEllipse(QPointF(0, 0), r_core, r_core)

        # Intense central white focal dot
        painter.setBrush(QColor(255, 255, 255, 255))
        painter.drawEllipse(QPointF(0, 0), 3.5, 3.5)

        # Central Labels
        painter.setPen(QColor(0, 243, 255, 190))
        font_core = QFont("Share Tech Mono", 7, QFont.Weight.Bold)
        font_core.setLetterSpacing(QFont.SpacingType.AbsoluteSpacing, 1.2)
        painter.setFont(font_core)
        painter.drawText(QRectF(-60, -r_core - 22, 120, 16), Qt.AlignmentFlag.AlignCenter, "SYS.AI // J.A.R.V.I.S.")
        painter.drawText(QRectF(-60, r_core + 8, 120, 16), Qt.AlignmentFlag.AlignCenter, self.current_state)

        painter.restore()

        # 13. HUD TELEMETRY CORNERS (Stitch Authentic Data Readouts)
        font_mono = QFont("Share Tech Mono", 9)
        font_mono.setLetterSpacing(QFont.SpacingType.AbsoluteSpacing, 1.5)
        painter.setFont(font_mono)

        # Top-Left Telemetry
        painter.setPen(QColor(0, 243, 255, 220))
        painter.drawText(30, 40, "JARVIS SYSTEM // MK-VII  [ONLINE]")
        painter.setPen(QColor(0, 243, 255, 140))
        painter.drawText(30, 58, "SYS_LOC: LOCAL_TERMINAL // SECURE_NODE")
        painter.drawText(30, 76, "CORE_SYNC: 99.984% [NOMINAL]")
        painter.drawText(30, 94, "RECOGNITION_MATRIX: ACTIVE_V8.2")

        # Top-Right Telemetry
        now_str = datetime.utcnow().strftime("%H:%M:%S.%f")[:-4] + " UTC"
        painter.setPen(QColor(0, 243, 255, 220))
        painter.drawText(w - 260, 40, now_str)
        painter.setPen(QColor(0, 243, 255, 140))
        painter.drawText(w - 260, 58, "DIAGNOSTIC_FRAME: 60.0 FPS")
        painter.drawText(w - 260, 76, "HOLOGRAPHIC_HUD_LAYER: 16-DCON")
        painter.drawText(w - 260, 94, "BANDWIDTH: 412.8 TB/S // SECURE")

        # Bottom-Left Telemetry
        painter.setPen(QColor(0, 243, 255, 130))
        painter.drawText(30, h - 80, "RADIAL_TOLERANCE: 0.00014 µm")
        painter.drawText(30, h - 62, "OPTICAL_PHASE: COHERENT_QUANTUM")
        painter.setPen(QColor(0, 243, 255, 200))
        painter.drawText(30, h - 44, f"STATE: {self.current_state}")

        # Bottom-Right Telemetry
        synapse_val = "78.4%" if self.current_state in ("PROCESSING", "EXECUTING") else "14.2%"
        painter.setPen(QColor(0, 243, 255, 130))
        painter.drawText(w - 260, h - 80, f"SYNAPSE_LOAD: {synapse_val}")
        painter.drawText(w - 260, h - 62, "AUDIO_BUS: RECEPTIVE")
        painter.drawText(w - 260, h - 44, "PROTOCOLS: CORE_OVERRIDE_ENABLED")

        painter.end()


class JarvisStitchWindow(QMainWindow):
    """
    JARVIS Windows Application upgraded to match the Stitch Holographic HUD design.
    """
    def __init__(self):
        super().__init__()
        self.setWindowTitle("J.A.R.V.I.S. // HOLOGRAPHIC HUD INTERFACE")
        self.resize(1280, 840)
        self.setMinimumSize(960, 680)

        # Global Stylesheet matching Stitch CSS
        self.setStyleSheet("""
            QMainWindow, QWidget#centralRoot {
                background-color: #01060B;
                color: #00F3FF;
                font-family: 'Share Tech Mono', 'Segoe UI', monospace;
            }
            QFrame#interactionPanel {
                background-color: rgba(1, 20, 34, 0.75);
                border-top: 1px solid rgba(0, 243, 255, 0.35);
                border-bottom: 1px solid rgba(0, 243, 255, 0.35);
                border-radius: 8px;
            }
            QLineEdit#commandInput {
                background-color: rgba(1, 20, 34, 0.85);
                border: 1px solid rgba(0, 243, 255, 0.45);
                border-radius: 6px;
                padding: 10px 14px;
                color: #C9F5FF;
                font-size: 13px;
                letter-spacing: 1px;
            }
            QLineEdit#commandInput:focus {
                border: 1px solid #00F3FF;
                background-color: rgba(2, 28, 46, 0.95);
            }
            QPushButton#transmitBtn {
                background-color: rgba(0, 50, 75, 0.85);
                color: #00F3FF;
                border: 1px solid #00F3FF;
                border-radius: 6px;
                padding: 9px 18px;
                font-weight: bold;
                font-size: 11px;
                letter-spacing: 1.5px;
            }
            QPushButton#transmitBtn:hover {
                background-color: rgba(0, 243, 255, 0.25);
            }
            QPushButton#micButton {
                background-color: qlineargradient(x1:0, y1:0, x2:0, y2:1, stop:0 #021C2E, stop:1 #010E18);
                border: 1px solid #00F3FF;
                border-radius: 24px;
                min-width: 48px;
                max-width: 48px;
                min-height: 48px;
                max-height: 48px;
                color: #00F3FF;
                font-size: 18px;
            }
            QPushButton#micButton:hover {
                background-color: rgba(0, 243, 255, 0.3);
                border: 2px solid #FFFFFF;
            }
            QPushButton.presetBtn {
                background-color: rgba(0, 243, 255, 0.08);
                color: rgba(0, 243, 255, 0.85);
                border: 1px solid rgba(0, 243, 255, 0.25);
                border-radius: 4px;
                padding: 4px 10px;
                font-size: 10px;
                letter-spacing: 1.2px;
            }
            QPushButton.presetBtn:hover {
                background-color: rgba(0, 243, 255, 0.2);
                color: #FFFFFF;
                border: 1px solid #00F3FF;
            }
        """)

        # Central Root Layout
        central = QWidget()
        central.setObjectName("centralRoot")
        self.setCentralWidget(central)
        root_layout = QVBoxLayout(central)
        root_layout.setContentsMargins(0, 0, 0, 0)
        root_layout.setSpacing(0)

        # 1. Main Canvas Area (Holographic HUD)
        self.hud_canvas = HolographicHudWidget(self)
        root_layout.addWidget(self.hud_canvas, 1)

        # 2. Bottom Floating Interaction Bar (Stitch Reference)
        bottom_container = QWidget()
        bottom_container.setAttribute(Qt.WidgetAttribute.WA_TranslucentBackground)
        bottom_layout = QVBoxLayout(bottom_container)
        bottom_layout.setContentsMargins(40, 0, 40, 20)
        bottom_layout.setAlignment(Qt.AlignmentFlag.AlignCenter)

        # Status & Live Transcript Box
        status_box = QFrame()
        status_box.setObjectName("interactionPanel")
        status_layout = QVBoxLayout(status_box)
        status_layout.setContentsMargins(16, 8, 16, 8)
        status_layout.setSpacing(4)
        status_layout.setAlignment(Qt.AlignmentFlag.AlignCenter)

        self.status_badge = QLabel("JARVIS: READY // AWAITING COMMAND")
        self.status_badge.setStyleSheet(
            "color: #00F3FF; font-weight: bold; font-size: 11px; letter-spacing: 2px;"
        )
        self.status_badge.setAlignment(Qt.AlignmentFlag.AlignCenter)
        status_layout.addWidget(self.status_badge)

        self.transcript_label = QLabel(
            "Say 'JARVIS', click the arc reactor microphone, or select a command below."
        )
        self.transcript_label.setStyleSheet(
            "color: #A0EEFF; font-size: 12px; letter-spacing: 1px;"
        )
        self.transcript_label.setAlignment(Qt.AlignmentFlag.AlignCenter)
        status_layout.addWidget(self.transcript_label)

        bottom_layout.addWidget(status_box)

        # Input & Mic Bar
        bar_layout = QHBoxLayout()
        bar_layout.setSpacing(10)
        bar_layout.setAlignment(Qt.AlignmentFlag.AlignCenter)

        self.mic_btn = QPushButton("🎙")
        self.mic_btn.setObjectName("micButton")
        self.mic_btn.setToolTip("Activate Vocal Matrix")
        self.mic_btn.clicked.connect(self.toggle_microphone)
        bar_layout.addWidget(self.mic_btn)

        self.cmd_input = QLineEdit()
        self.cmd_input.setObjectName("commandInput")
        self.cmd_input.setPlaceholderText("ENTER DIRECTIVE (e.g. 'run diagnostics', 'calibrate hud', 'power protocol')...")
        self.cmd_input.setFixedWidth(520)
        self.cmd_input.returnPressed.connect(self.transmit_command)
        bar_layout.addWidget(self.cmd_input)

        self.transmit_btn = QPushButton("TRANSMIT")
        self.transmit_btn.setObjectName("transmitBtn")
        self.transmit_btn.clicked.connect(self.transmit_command)
        bar_layout.addWidget(self.transmit_btn)

        bottom_layout.addLayout(bar_layout)

        # Quick Directives Row
        presets_layout = QHBoxLayout()
        presets_layout.setSpacing(8)
        presets_layout.setAlignment(Qt.AlignmentFlag.AlignCenter)

        for text in ["DIAGNOSTIC SCAN", "CALIBRATE HUD", "POWER PROTOCOL", "FULL TELEMETRY"]:
            btn = QPushButton(f'"{text}"')
            btn.setProperty("class", "presetBtn")
            btn.clicked.connect(lambda checked=False, t=text: self.execute_directive(t))
            presets_layout.addWidget(btn)

        bottom_layout.addLayout(presets_layout)
        root_layout.addWidget(bottom_container)

    def toggle_microphone(self):
        if self.hud_canvas.current_state == "LISTENING":
            self.hud_canvas.set_state("IDLE")
            self.status_badge.setText("JARVIS: READY // AWAITING COMMAND")
            self.transcript_label.setText("Vocal matrix returned to standby.")
        else:
            self.hud_canvas.set_state("LISTENING")
            self.status_badge.setText("JARVIS: LISTENING...")
            self.transcript_label.setText("Listening... speak directive now.")
            # Auto-transition demo after 3 seconds if simulating
            QTimer.singleShot(3200, lambda: self.execute_directive("DIAGNOSTIC SCAN"))

    def transmit_command(self):
        text = self.cmd_input.text().strip()
        if not text:
            return
        self.cmd_input.clear()
        self.execute_directive(text)

    def execute_directive(self, directive):
        cmd = directive.upper()
        self.hud_canvas.set_state("PROCESSING", f'PROCESSING DIRECTIVE: "{cmd}"')
        self.status_badge.setText("JARVIS: ANALYZING DIRECTIVE...")
        self.transcript_label.setText(f'PROCESSING: "{cmd}"')

        # Multi-stage execution simulation matching Stitch JavaScript
        QTimer.singleShot(1100, lambda: self._apply_directive(cmd))

    def _apply_directive(self, cmd):
        self.hud_canvas.set_state("EXECUTING")
        self.status_badge.setText("JARVIS: ENGAGING PROTOCOLS...")

        if "DIAGNOSTIC" in cmd or "SCAN" in cmd:
            response = "Diagnostics nominal, sir. All holographic rings calibrated to 0.01% tolerance."
        elif "CALIBRATE" in cmd or "HUD" in cmd:
            response = "HUD realignment complete. Projection optics operating at maximum luminous efficiency."
        elif "POWER" in cmd or "PROTOCOL" in cmd or "SHIELD" in cmd:
            response = "Power protocols engaged. Auxiliary arcs synchronized with central core."
        elif "TELEMETRY" in cmd or "STATUS" in cmd:
            response = "Full telemetry active. Global positioning locked, neural latency is under 2ms."
        else:
            response = f"Understood, sir. Executing command directive for: {cmd}."

        QTimer.singleShot(1300, lambda: self._finish_directive(response))

    def _finish_directive(self, response_text):
        self.hud_canvas.set_state("SUCCESS", f'"{response_text}"')
        self.status_badge.setText("JARVIS: DIRECTIVE ACCOMPLISHED")
        self.transcript_label.setText(f'"{response_text}"')

        # Reset to standby after 4 seconds
        QTimer.singleShot(4000, lambda: self._reset_standby())

    def _reset_standby(self):
        if self.hud_canvas.current_state == "SUCCESS":
            self.hud_canvas.set_state("IDLE")
            self.status_badge.setText("JARVIS: READY // AWAITING COMMAND")


if __name__ == "__main__":
    app = QApplication(sys.argv)
    window = JarvisStitchWindow()
    window.show()
    sys.exit(app.exec())
