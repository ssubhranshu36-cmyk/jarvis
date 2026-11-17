import sys
import math
from datetime import datetime

from PySide6.QtWidgets import (
    QApplication, QMainWindow, QWidget, QLabel, QPushButton,
    QVBoxLayout, QHBoxLayout, QFrame, QLineEdit, QTextEdit,
    QSizePolicy
)
from PySide6.QtCore import Qt, QTimer
from PySide6.QtGui import QPainter, QColor, QPen, QFont


class ArcReactor(QWidget):
    def __init__(self):
        super().__init__()
        self.phase = 0
        self.setMinimumSize(280, 280)

        self.timer = QTimer(self)
        self.timer.timeout.connect(self.animate)
        self.timer.start(40)

    def animate(self):
        self.phase = (self.phase + 2) % 360
        self.update()

    def paintEvent(self, event):
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing)

        cx = self.width() / 2
        cy = self.height() / 2
        radius = min(self.width(), self.height()) * 0.34

        glow = QColor(0, 190, 255, 35)
        painter.setBrush(glow)
        painter.setPen(Qt.PenStyle.NoPen)
        painter.drawEllipse(int(cx-radius-25), int(cy-radius-25),
                            int((radius+25)*2), int((radius+25)*2))

        for i in range(3):
            pen = QPen(QColor(0, 190, 255, 150 - i*35), 2)
            painter.setPen(pen)
            painter.setBrush(Qt.BrushStyle.NoBrush)
            r = radius - i*13
            painter.drawEllipse(int(cx-r), int(cy-r), int(r*2), int(r*2))

        painter.save()
        painter.translate(cx, cy)
        painter.rotate(self.phase)
        painter.setPen(QPen(QColor("#00D9FF"), 4))
        painter.drawLine(int(-radius), 0, int(radius), 0)
        painter.drawLine(0, int(-radius), 0, int(radius))
        painter.restore()

        painter.setBrush(QColor("#00D9FF"))
        painter.setPen(Qt.PenStyle.NoPen)
        painter.drawEllipse(int(cx-12), int(cy-12), 24, 24)

        painter.setPen(QColor("#FFFFFF"))
        painter.setFont(QFont("Segoe UI", 12, QFont.Weight.Bold))
        painter.drawText(
            int(cx-65), int(cy+radius+38), 130, 30,
            Qt.AlignmentFlag.AlignCenter, "J.A.R.V.I.S"
        )


class JarvisWindow(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle("JARVIS | Personal AI Assistant")
        self.resize(1200, 760)
        self.setMinimumSize(900, 600)

        self.setStyleSheet("""
            QMainWindow, QWidget {
                background-color: #07111D;
                color: #D9F6FF;
                font-family: 'Segoe UI';
            }
            QFrame#panel {
                background-color: #0C1B2A;
                border: 1px solid #173B50;
                border-radius: 14px;
            }
            QLabel#heading {
                color: #00D9FF;
                font-size: 22px;
                font-weight: bold;
            }
            QLabel#muted {
                color: #7795A8;
                font-size: 12px;
            }
            QPushButton {
                background-color: #102B3E;
                color: #C9F5FF;
                border: 1px solid #176080;
                border-radius: 8px;
                padding: 11px;
                text-align: left;
            }
            QPushButton:hover {
                background-color: #16435B;
                border: 1px solid #00D9FF;
            }
            QLineEdit {
                background-color: #071522;
                border: 1px solid #176080;
                border-radius: 8px;
                padding: 12px;
                color: white;
            }
            QTextEdit {
                background-color: #071522;
                border: none;
                color: #D9F6FF;
                font-size: 13px;
            }
        """)

        root = QWidget()
        self.setCentralWidget(root)
        main = QHBoxLayout(root)
        main.setContentsMargins(16, 16, 16, 16)
        main.setSpacing(14)

        # Sidebar
        sidebar = QFrame()
        sidebar.setObjectName("panel")
        sidebar.setFixedWidth(190)
        side = QVBoxLayout(sidebar)

        logo = QLabel("J.A.R.V.I.S")
        logo.setObjectName("heading")
        side.addWidget(logo)
        side.addWidget(QLabel("PERSONAL AI SYSTEM"))

        for name in ["Dashboard", "AI Assistant", "Voice Control",
                     "Memory", "PC Automation", "Settings"]:
            btn = QPushButton("  " + name)
            side.addWidget(btn)

        side.addStretch()
        side.addWidget(QLabel("SYSTEM VERSION 0.1"))
        main.addWidget(sidebar)

        # Center dashboard
        center = QFrame()
        center.setObjectName("panel")
        center_layout = QVBoxLayout(center)
        center_layout.setAlignment(Qt.AlignmentFlag.AlignCenter)

        title = QLabel("GOOD DAY, SIR.")
        title.setObjectName("heading")
        title.setAlignment(Qt.AlignmentFlag.AlignCenter)
        center_layout.addWidget(title)

        subtitle = QLabel("ALL SYSTEMS READY")
        subtitle.setObjectName("muted")
        subtitle.setAlignment(Qt.AlignmentFlag.AlignCenter)
        center_layout.addWidget(subtitle)

        self.clock = QLabel()
        self.clock.setStyleSheet("font-size: 24px; color: #FFFFFF;")
        self.clock.setAlignment(Qt.AlignmentFlag.AlignCenter)
        center_layout.addWidget(self.clock)

        self.core = ArcReactor()
        self.core.setSizePolicy(
            QSizePolicy.Policy.Expanding,
            QSizePolicy.Policy.Expanding
        )
        center_layout.addWidget(self.core)

        self.status = QLabel("JARVIS CORE INITIALIZED")
        self.status.setStyleSheet("color: #00D9FF; font-size: 13px;")
        self.status.setAlignment(Qt.AlignmentFlag.AlignCenter)
        center_layout.addWidget(self.status)

        main.addWidget(center, 1)

        # Chat panel
        chat = QFrame()
        chat.setObjectName("panel")
        chat.setFixedWidth(300)
        chat_layout = QVBoxLayout(chat)

        chat_title = QLabel("AI COMMUNICATION")
        chat_title.setObjectName("heading")
        chat_layout.addWidget(chat_title)

        self.messages = QTextEdit()
        self.messages.setReadOnly(True)
        self.messages.setPlainText(
            "JARVIS: Good day.\\n\\n"
            "JARVIS: Desktop interface initialized. "
            "I am ready for your instructions.\\n"
        )
        chat_layout.addWidget(self.messages, 1)

        self.entry = QLineEdit()
        self.entry.setPlaceholderText("Type a message...")
        self.entry.returnPressed.connect(self.send_message)
        chat_layout.addWidget(self.entry)

        send = QPushButton("Send Message")
        send.clicked.connect(self.send_message)
        chat_layout.addWidget(send)

        voice = QPushButton("VOICE CONTROL (COMING SOON)")
        voice.setEnabled(False)
        chat_layout.addWidget(voice)

        main.addWidget(chat)

        self.update_clock()
        clock_timer = QTimer(self)
        clock_timer.timeout.connect(self.update_clock)
        clock_timer.start(1000)

    def update_clock(self):
        self.clock.setText(datetime.now().strftime("%H:%M:%S"))

    def send_message(self):
        message = self.entry.text().strip()
        if not message:
            return

        self.messages.append("YOU: " + message)
        self.messages.append(
            "JARVIS: Message received. AI engine integration is "
            "the next development stage.\\n"
        )
        self.entry.clear()


if __name__ == "__main__":
    app = QApplication(sys.argv)
    window = JarvisWindow()
    window.show()
    sys.exit(app.exec())

