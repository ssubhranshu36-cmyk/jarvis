# JARVIS — Personal AI Assistant

An Iron Man-inspired personal AI assistant with cross-platform clients for Android and Windows.

---

## Project Structure

```
jarvis/
├── JARVIS_Android/          # Android Native HUD Client (Kotlin / Gradle)
│   ├── app/
│   │   ├── src/main/java/com/example/jarvishud/
│   │   │   └── MainActivity.kt    # Custom Canvas HUD, Gyroscope Parallax, Speech, Battery
│   │   ├── src/main/AndroidManifest.xml
│   │   └── build.gradle.kts
│   ├── build.gradle.kts
│   ├── settings.gradle.kts
│   ├── gradle.properties
│   ├── gradlew
│   └── gradlew.bat
│
├── JARVIS_Windows/          # Windows Desktop Client (PySide6)
│   └── main.py              # Dark HUD interface with animated Arc Reactor, live clock, chat
│
└── .gitignore               # Excludes build artifacts, local credentials, and tooling
```

---

## Features

### Android Client (`JARVIS_Android`)
- **Interactive Canvas HUD:** Procedurally rendered Iron Man HUD with rotating rings, crosshairs, and live status readouts.
- **Gyroscope Parallax:** Screen tilt movement responding to device gyroscope with low-pass filter smoothing.
- **Voice Commands:** Speech recognition with commands for Camera, Settings, Google Search, YouTube, Maps, Night Mode, and Scanner.
- **Lifecycle & Permission Hardened:** Modern Activity Result API microphone permission handling, Android 14+ battery broadcast receiver export compliance, and guarded intent execution.

### Windows Client (`JARVIS_Windows`)
- **PySide6 Sci-Fi UI:** Dark-themed desktop interface with custom Iron Man Arc Reactor animation.
- **System Telemetry:** Real-time clock and core status monitoring.
- **Chat Interface:** Communication panel for interacting with the AI engine.

---

## Getting Started

### Android Build
Requires **JDK 17** and **Android SDK (compileSdk 34)**:
```bash
cd JARVIS_Android
./gradlew assembleDebug
```

### Windows Run
Requires **Python 3.10–3.14** and **PySide6**:
```bash
pip install PySide6
python JARVIS_Windows/main.py
```
