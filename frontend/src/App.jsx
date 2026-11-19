import React, { useState, useEffect } from 'react';
import StitchBackground from './components/StitchBackground';
import StitchTelemetryCorners from './components/StitchTelemetryCorners';
import StitchCenterHud from './components/StitchCenterHud';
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
    '"Say \'JARVIS\', click the arc reactor microphone, or select a command below."'
  );
  const [telemetry, setTelemetry] = useState(null);
  const [isWsConnected, setIsWsConnected] = useState(false);

  useEffect(() => {
    // Initial fetch of system status from backend
    api.getSystemStatus()
      .then(setTelemetry)
      .catch((e) => console.warn('Backend telemetry initial fetch note:', e));

    // Connect WebSocket for real-time telemetry streaming (1 Hz)
    wsService.connect();

    const unsubTelem = wsService.subscribeTelemetry((payload) => {
      if (payload.type === 'TELEMETRY_UPDATE') {
        setTelemetry(payload.data);
        setIsWsConnected(true);
      }
    });

    const unsubEvents = wsService.subscribeEvents((payload) => {
      if (payload.type === 'VOICE_STATUS') {
        if (payload.data?.is_speaking) {
          setHudState('SPEAKING');
        } else if (hudState === 'SPEAKING') {
          setHudState('IDLE');
        }
      }
    });

    return () => {
      unsubTelem();
      unsubEvents();
      wsService.disconnect();
    };
  }, [hudState]);

  // Core Arc Reactor click toggles state cycle
  const handleCoreClick = () => {
    const states = ['IDLE', 'LISTENING', 'PROCESSING', 'SPEAKING', 'EXECUTING', 'SUCCESS'];
    const nextIdx = (states.indexOf(hudState) + 1) % states.length;
    const nextState = states[nextIdx];
    setHudState(nextState);
    setTranscript(`Direct core engagement: Switched to ${nextState} protocol.`);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden flex items-center justify-center select-none bg-[#01060b]">
      {/* Ambient Visual Layers: Scanlines, Vignette, Beams, Canvas Particles */}
      <StitchBackground />

      {/* Top Center Navigation Bar */}
      <StitchNavigationBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isWsConnected={isWsConnected}
      />

      {/* 4 Peripheral Telemetry Corners */}
      <StitchTelemetryCorners state={hudState} telemetry={telemetry} />

      {/* Center Holographic SVG HUD + Overlaid Voice Waveform Canvas */}
      <StitchCenterHud state={hudState} onCoreClick={handleCoreClick} />

      {/* Bottom Voice & Directive Interaction Terminal */}
      <StitchCommandPanel
        state={hudState}
        onStateChange={setHudState}
        transcript={transcript}
        onTranscriptChange={setTranscript}
      />

      {/* Holographic HUD Modal for Subsystem Views */}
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
              setHudState('SUCCESS');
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
