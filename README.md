<<<<<<< HEAD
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
=======
# J.A.R.V.I.S

### Just A Rather Very Intelligent System

\<p align="center">   \<strong>A Next-Generation Personal AI Assistant\</strong>   \<br/>   Inspired by the intelligent holographic AI system from Iron Man. \</p>

\<p align="center">   \<img src="[https://img.shields.io/badge/Project-JARVIS-00D9FF?style=for-the-badge&logo=android&logoColor=white](https://img.shields.io/badge/Project-JARVIS-00D9FF?style=for-the-badge\&logo=android\&logoColor=white)" />   \<img src="[https://img.shields.io/badge/Platform-Android-3DDC84?style=for-the-badge&logo=android&logoColor=white](https://img.shields.io/badge/Platform-Android-3DDC84?style=for-the-badge\&logo=android\&logoColor=white)" />   \<img src="[https://img.shields.io/badge/Language-Kotlin-7F52FF?style=for-the-badge&logo=kotlin&logoColor=white](https://img.shields.io/badge/Language-Kotlin-7F52FF?style=for-the-badge\&logo=kotlin\&logoColor=white)" />   \<img src="[https://img.shields.io/badge/Status-In%20Development-orange?style=for-the-badge](https://img.shields.io/badge/Status-In%20Development-orange?style=for-the-badge)" /> \</p>

---

## 🚀 About JARVIS

**JARVIS (Just A Rather Very Intelligent System)** is a personal AI assistant project designed to bring a futuristic, intelligent and voice-first computing experience to everyday devices.

Inspired by Tony Stark's JARVIS from the Iron Man universe, the project aims to combine artificial intelligence, voice interaction, system automation and an immersive holographic interface into one unified assistant.

The vision is to create an assistant that can listen, understand, respond, interact with devices and execute commands through natural language.

JARVIS is being developed with a long-term vision of supporting both Android smartphones and Windows computers through a shared AI intelligence system.

## 🎯 Vision

To build a personal AI assistant that feels less like a conventional chatbot and more like an intelligent operating system companion.

The core objectives are:

- Natural voice-based interaction.
- Intelligent conversational responses.
- Real-time command execution.
- Futuristic holographic user interface.
- Device monitoring and system interaction.
- Cross-device integration.
- Personalized AI assistance.

## ✨ Current Features

The initial Android HUD implementation includes:

| Feature               | Description                                      |
| --------------------- | ------------------------------------------------ |
| Holographic HUD       | Custom Android Canvas-based futuristic interface |
| Voice Recognition     | Speech input using Android speech recognition    |
| Gyroscope Interaction | HUD movement responsive to device orientation    |
| Battery Monitoring    | Displays device battery percentage on request    |
| System Diagnostics    | Basic system status command                      |
| Camera Access         | Launches the device camera                       |
| Settings Access       | Opens Android system settings                    |
| Web Search            | Voice-triggered Google search                    |
| YouTube Search        | Search YouTube through voice commands            |
| Navigation            | Opens Google Maps navigation                     |
| Night Mode            | Toggle the HUD night mode                        |
| Scanner Mode          | Activate and deactivate the scanning animation   |

**Note:** These are initial command-driven features. Full conversational AI, continuous wake-word detection and autonomous AI tool execution are planned developments, not currently implemented features.

## 🌀 JARVIS Holographic Interface

The visual direction is inspired by the holographic computer systems in Iron Man.

The planned interface focuses on:

- Full-screen holographic environment.
- Intricate concentric circular HUD structures.
- Independently rotating cyan holographic rings.
- Animated scanning elements.
- Floating technical indicators.
- Real-time voice-reactive visual effects.
- Interactive central HUD visualization.
- Minimal, immersive interface design.

The objective is to transform the interface into a living holographic environment rather than a conventional dashboard.

## 🎙️ Voice Interaction

JARVIS is designed around voice-first interaction.

The intended interaction flow:

1. User activates voice input.
2. JARVIS listens to the command.
3. Speech is converted into text.
4. The command is interpreted.
5. The requested action is executed when supported and authorized.
6. JARVIS communicates the result.

Example commands supported by the initial Android implementation:

```text
Activate HUD
System status
Show battery
Open camera
Open settings
Search YouTube [query]
Search the web [query]
Navigate to [destination]
Night mode
Start scan
Stop scan
Deactivate HUD
```

## 🛠️ Technology Stack

### Android Application

| Technology                 | Purpose                                  |
| -------------------------- | ---------------------------------------- |
| Kotlin                     | Primary programming language             |
| Android SDK                | Android application development          |
| Android Canvas             | Custom holographic HUD rendering         |
| Android SensorManager      | Gyroscope interaction                    |
| Android Speech Recognition | Voice command input                      |
| Android Intents            | Device actions and application launching |
| Gradle Kotlin DSL          | Build configuration                      |

### Planned Technologies

The following technologies are being considered for future development:

| Technology                | Planned Purpose                  |
| ------------------------- | -------------------------------- |
| Three.js / WebGL          | Advanced holographic 3D graphics |
| React / React Three Fiber | Full-screen web HUD              |
| Python / FastAPI          | AI backend                       |
| Gemini API                | Conversational intelligence      |
| WebSocket                 | Real-time communication          |
| SQLite                    | Local data and memory storage    |
| Text-to-Speech            | Spoken AI responses              |
| Speech-to-Text            | Natural voice interaction        |

These are proposed technologies and are not all integrated into the current Android application.

## 🏗️ Project Architecture

The long-term architecture is planned around a shared AI intelligence engine.

```text
                  J.A.R.V.I.S
                       |
              AI INTELLIGENCE CORE
                       |
          ---------------------------
          |            |            |
      AI ENGINE      MEMORY       TOOLS
          |            |            |
          ---------------------------
                       |
                SECURE BACKEND
                       |
             -------------------
             |                 |
        ANDROID APP       WINDOWS APP
             |                 |
        MOBILE HUD        DESKTOP HUD
```

Both platforms are intended to communicate with the same backend, enabling consistent conversations and shared user-approved memory.

## 📱 Android Project Structure

The current Android project is organized as follows:

```text
JARVIS/
│
├── app/
│   ├── build.gradle.kts
│   │
│   └── src/
│       └── main/
│           ├── java/
│           │   └── com/
│           │       └── example/
│           │           └── jarvishud/
│           │               └── MainActivity.kt
│           │
│           ├── res/
│           │   └── values/
│           │       └── styles.xml
│           │
│           └── AndroidManifest.xml
│
├── build.gradle.kts
├── settings.gradle.kts
├── .gitignore
└── README.md
```

## ⚙️ Installation and Setup

### Requirements

- Windows, macOS or Linux development computer.
- Android Studio.
- JDK compatible with the Android Gradle Plugin.
- Android SDK 35.
- Git.
- An Android device or emulator running Android 8.0 or later.

### 1. Clone the repository

```bash
git clone https://github.com/ssubhranshu36-cmyk/jarvis.git
```

### 2. Open the project

Open the cloned project folder in Android Studio.

Allow Gradle to synchronize and install any required Android SDK components.

### 3. Build the application

The repository's initial project does not include a Gradle wrapper. After generating the wrapper through Android Studio or a compatible Gradle installation, run:

**Windows:**

```powershell
.\gradlew.bat assembleDebug
```

**Linux / macOS:**

```bash
./gradlew assembleDebug
```

### 4. Install the application

```bash
adb install app/build/outputs/apk/debug/app-debug.apk
```

### 5. Grant permissions

Allow microphone access when prompted to use voice commands.

Gyroscope interaction requires a compatible device sensor.

## 🔐 Permissions

The initial Android application declares the following permissions:

| Permission   | Purpose                               |
| ------------ | ------------------------------------- |
| RECORD_AUDIO | Voice command recognition             |
| INTERNET     | Network-based features                |
| BODY_SENSORS | Sensor-related permission declaration |

Actual device sensor availability and runtime permission requirements depend on the Android device and API level.

## 🗺️ Development Roadmap

JARVIS is being developed in multiple phases.

### Phase 1 — Android Foundation

- [x] Initial Kotlin Android application
- [x] Custom Canvas HUD
- [x] Basic voice command recognition
- [x] Gyroscope interaction
- [x] Battery information
- [x] Basic device command execution
- [ ] Improve application architecture
- [ ] Improve lifecycle and permission handling

### Phase 2 — Advanced Holographic HUD

- [ ] Full-screen cinematic HUD
- [ ] Complex concentric holographic rings
- [ ] Independent ring animations
- [ ] Advanced scanning effects
- [ ] Particle and energy effects
- [ ] Voice-reactive visualization
- [ ] Performance optimization

### Phase 3 — AI Intelligence

- [ ] Gemini API integration
- [ ] Natural language understanding
- [ ] Conversational AI
- [ ] Text-to-speech responses
- [ ] Persistent user-approved memory
- [ ] Context-aware assistance

### Phase 4 — Advanced Voice System

- [ ] Improved voice interaction
- [ ] Listening, thinking and speaking states
- [ ] Wake-word detection
- [ ] Real-time speech processing
- [ ] Intelligent command routing

### Phase 5 — Windows Integration

- [ ] Windows desktop application
- [ ] Full-screen desktop holographic HUD
- [ ] Windows application launching
- [ ] Desktop system monitoring
- [ ] Voice-controlled desktop operations

### Phase 6 — Cross-Device Intelligence

- [ ] Shared AI backend
- [ ] Android and Windows synchronization
- [ ] Shared conversation history
- [ ] Secure device authentication
- [ ] Cross-device memory
- [ ] Real-time communication

## 🔒 Security and Privacy

Security is an important part of the JARVIS development roadmap.

Planned security principles include:

- Secure API communication.
- Protected API credentials.
- User-controlled permissions.
- Explicit authorization for sensitive actions.
- Secure memory storage.
- Protection of personal information.

Never commit API keys, passwords, signing credentials or private configuration files to GitHub.

## 🤝 Contributing

JARVIS is an evolving personal AI development project.

Contributions, suggestions, bug reports and ideas are welcome.

To contribute:

1. Fork the repository.
2. Create a new branch.
3. Make your changes.
4. Test your implementation.
5. Submit a pull request.

```bash
git checkout -b feature/your-feature
git add .
git commit -m "Add: your feature"
git push origin feature/your-feature
```

## 👨‍💻 Developer

**Project:** JARVIS — Just A Rather Very Intelligent System

**GitHub:** [@ssubhranshu36-cmyk](https://github.com/ssubhranshu36-cmyk)

**Repository:** [github.com/ssubhranshu36-cmyk/jarvis](https://github.com/ssubhranshu36-cmyk/jarvis)

## 📜 License

No open-source license has been selected for this project yet.

All rights are reserved by the project owner unless a license is added to this repository.

## ⭐ Support the Project

If you find the JARVIS project interesting, consider starring the repository on GitHub.

Your feedback, ideas and suggestions can help shape the future of JARVIS.

---

\<p align="center">
&#x20; \<strong>J.A.R.V.I.S\</strong>
&#x20; \<br/>
&#x20; \<em>"At your service."\</em>
&#x20; \<br/>\<br/>
&#x20; Building the future of personal AI assistance.
\</p>
>>>>>>> 9587f1f7020e1168d6a6d5fd275ad18d2ef76edd

---

## Python 3.12 Backend Environment Setup & Troubleshooting

For reproducible Windows setup using the isolated Python 3.12 virtual environment (`.venv312`), pinned dependencies ([requirements.txt](requirements.txt)), startup diagnostics (`python -m backend.core.startup_checks`), and troubleshooting of `datasets` namespace shadowing, see [docs/BACKEND_SETUP_AND_TROUBLESHOOTING.md](docs/BACKEND_SETUP_AND_TROUBLESHOOTING.md).

Quick start from repository root:

```powershell
py -3.12 -m venv .venv312
.\.venv312\Scripts\python.exe -m pip install --default-timeout=300 --retries 10 -r requirements.txt
.\.venv312\Scripts\python.exe -m backend.core.startup_checks
.\scripts\run_web_backend.ps1
```
