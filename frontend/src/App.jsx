import React, { useState, useEffect } from 'react';
import StitchBackground from './components/StitchBackground';
import StitchTelemetryCorners from './components/StitchTelemetryCorners';
import HolographicHud3D from './components/hologram/HolographicHud3D';
import StitchCommandPanel from './components/StitchCommandPanel';
import StitchNavigationBar from './components/StitchNavigationBar';
import StitchHudModal from './components/StitchHudModal';

import SystemMonitorView from './components/SystemMonitorView';
import CommandConsoleView from './components/CommandConsoleView';
import VoiceInterfaceView from './components/VoiceInterfaceView';
import StorageView from './components/StorageView';
import DiagnosticsView from './components/DiagnosticsView';

import { wsService } from './services/websocket';
import { api } from './services/api';

import './styles/stitch.css';

export default function App() {
  const [activeTab, setActiveTab] = useState('hud');
  const [hudState, setHudState] = useState('IDLE');
  const [transcript, setTranscript] = useState(
    '"Say \'JARVIS\', click the 3D Arc Reactor, or dispatch a directive below."'
  );
  const [telemetry, setTelemetry] = useState(null);
  const [isWsConnected, setIsWsConnected] = useState(false);

  useEffect(() => {
    // Initial fetch of system status from backend
    api.getSystemStatus()
      .then((data) => {
        setTelemetry(data);
        setIsWsConnected(true);
      })
      .catch((e) => {
        console.warn('Backend telemetry initial fetch note:', e);
        setHudState('DISCONNECTED');
        setTranscript(
          'PLATFORM NOTICE: Backend link offline or brain boundary disconnected.'
        );
      });

    // Connect WebSocket for real-time telemetry streaming (1 Hz)
    wsService.connect();

    const unsubTelem = wsService.subscribeTelemetry((payload) => {
      if (payload.type === 'TELEMETRY_UPDATE') {
        setTelemetry(payload.data);
        setIsWsConnected(true);
        // If we were previously marked disconnected, return to IDLE
        setHudState((prev) => (prev === 'DISCONNECTED' ? 'IDLE' : prev));
      }
    });

    const unsubEvents = wsService.subscribeEvents((payload) => {
      if (payload.type === 'VOICE_STATUS') {
        if (payload.data?.is_speaking) {
          setHudState('SPEAKING');
        } else {
          setHudState((prev) => (prev === 'SPEAKING' ? 'IDLE' : prev));
        }
      }
    });

    return () => {
      unsubTelem();
      unsubEvents();
      wsService.disconnect();
    };
  }, []);

  // Arc Reactor core click cycles through all real platform states
  const handleCoreClick = () => {
    const states = [
      'IDLE',
      'LISTENING',
      'PROCESSING',
      'RESPONDING',
      'SPEAKING',
      'EXECUTING',
      'ERROR',
      'DISCONNECTED',
    ];
    const nextIdx = (states.indexOf(hudState) + 1) % states.length;
    const nextState = states[nextIdx];
    setHudState(nextState);

    switch (nextState) {
      case 'IDLE':
        setTranscript('Core state: IDLE // System standing by.');
        break;
      case 'LISTENING':
        setTranscript('Core state: LISTENING // Acoustic sensor array receptive.');
        break;
      case 'PROCESSING':
        setTranscript('Core state: PROCESSING // Quantum neural matrix analyzing...');
        break;
      case 'RESPONDING':
        setTranscript('Core state: RESPONDING // Synthesizing response telemetry.');
        break;
      case 'SPEAKING':
        setTranscript('Core state: SPEAKING // Outbound voice frequency bus active.');
        break;
      case 'EXECUTING':
        setTranscript('Core state: EXECUTING // High-priority process protocol engaged.');
        break;
      case 'ERROR':
        setTranscript('Core state: ERROR // Diagnostic fault detected in subsystem.');
        break;
      case 'DISCONNECTED':
        setTranscript(
          'Core state: DISCONNECTED // Brain adapter is an empty boundary only.'
        );
        break;
      default:
        break;
    }
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden flex items-center justify-center select-none bg-[#01060b]">
      {/* Ambient Visual Layers: CRT Scanlines, Grid Vignette, Volumetric Light Beams */}
      <StitchBackground />

      {/* Top Center Navigation Bar with Framer Motion */}
      <StitchNavigationBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isWsConnected={isWsConnected}
        state={hudState}
      />

      {/* 4 Peripheral Floating Telemetry Corners with Framer Motion */}
      <StitchTelemetryCorners state={hudState} telemetry={telemetry} />

      {/* Centerpiece 3D WebGL Holographic HUD (Three.js / React Three Fiber) */}
      <HolographicHud3D state={hudState} onCoreClick={handleCoreClick} />

      {/* Bottom Floating Voice & Directive Console with Framer Motion */}
      <StitchCommandPanel
        state={hudState}
        onStateChange={setHudState}
        transcript={transcript}
        onTranscriptChange={setTranscript}
      />

      {/* Holographic HUD Modals for Subsystems */}
      {activeTab === 'telemetry' && (
        <StitchHudModal
          title="SYSTEM TELEMETRY & HARDWARE MATRIX"
          subtitle="REAL-TIME PSUTIL SENSORS // FASTAPI SSE & WEBSOCKET"
          onClose={() => setActiveTab('hud')}
        >
          <SystemMonitorView telemetry={telemetry} nightMode={false} />
        </StitchHudModal>
      )}

      {activeTab === 'commands' && (
        <StitchHudModal
          title="TACTICAL COMMAND DISPATCH CONSOLE"
          subtitle="WINDOWS APPLICATION EXECUTION & AUDIT LOG"
          onClose={() => setActiveTab('hud')}
        >
          <CommandConsoleView
            nightMode={false}
            onCommandExecuted={(res) => {
              setTranscript(`Command Dispatched: ${res.name} (PID: ${res.pid || 'ACTIVE'})`);
              setHudState('EXECUTING');
              setTimeout(() => setHudState('IDLE'), 2500);
            }}
          />
        </StitchHudModal>
      )}

      {activeTab === 'voice' && (
        <StitchHudModal
          title="AUDIO BUS & SPEECH SYNTHESIS ENGINE"
          subtitle="DUAL-PIPELINE TTS & SPEECH RECOGNITION"
          onClose={() => setActiveTab('hud')}
        >
          <VoiceInterfaceView nightMode={false} />
        </StitchHudModal>
      )}

      {activeTab === 'storage' && (
        <StitchHudModal
          title="QUANTUM MEMORY & KEY-VALUE VAULT"
          subtitle="CROSS-DEVICE SYNCHRONIZED SQLITE STORAGE"
          onClose={() => setActiveTab('hud')}
        >
          <StorageView nightMode={false} />
        </StitchHudModal>
      )}

      {activeTab === 'diagnostics' && (
        <StitchHudModal
          title="JARVIS MK-VII COMPONENT DIAGNOSTICS"
          subtitle="END-TO-END SUBSYSTEM HEALTH & INTEGRATION CHECK"
          onClose={() => setActiveTab('hud')}
        >
          <DiagnosticsView nightMode={false} />
        </StitchHudModal>
      )}
    </div>
  );
}
