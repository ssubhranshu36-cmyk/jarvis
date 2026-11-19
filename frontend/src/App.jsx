import React, { useState, useEffect } from 'react';
import NavigationBar from './components/NavigationBar';
import HolographicHudCanvas from './components/HolographicHudCanvas';
import SystemMonitorView from './components/SystemMonitorView';
import CommandConsoleView from './components/CommandConsoleView';
import VoiceInterfaceView from './components/VoiceInterfaceView';
import StorageView from './components/StorageView';
import BrainBoundaryView from './components/BrainBoundaryView';
import DiagnosticsView from './components/DiagnosticsView';
import { wsService } from './services/websocket';
import { api } from './services/api';
import './styles/hud.css';

export default function App() {
  const [activeTab, setActiveTab] = useState('hud');
  const [nightMode, setNightMode] = useState(false);
  const [hudState, setHudState] = useState('STANDBY');
  const [telemetry, setTelemetry] = useState(null);
  const [isWsConnected, setIsWsConnected] = useState(false);
  const [statusNotification, setStatusNotification] = useState('JARVIS MK-VII Web Architecture Active.');

  useEffect(() => {
    // Initial fetch of system status
    api.getSystemStatus()
      .then(setTelemetry)
      .catch((e) => console.warn('Initial telemetry failed', e));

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
        setHudState(payload.data?.is_speaking ? 'SPEAKING' : 'STANDBY');
      }
    });

    return () => {
      unsubTelem();
      unsubEvents();
      wsService.disconnect();
    };
  }, []);

  const handleCoreClick = () => {
    const states = ['STANDBY', 'LISTENING', 'PROCESSING', 'SPEAKING'];
    const nextIdx = (states.indexOf(hudState) + 1) % states.length;
    setHudState(states[nextIdx]);
    setStatusNotification(`HUD State cycled to: ${states[nextIdx]}`);
  };

  const primaryColor = nightMode ? 'var(--jarvis-red)' : 'var(--jarvis-cyan)';
  const brightColor = nightMode ? 'var(--jarvis-red-bright)' : 'var(--jarvis-cyan-bright)';

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--jarvis-void)' }}>
      <div className="scanlines" />

      {/* Top HUD Navigation Bar */}
      <NavigationBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        nightMode={nightMode}
        onToggleNightMode={() => setNightMode(!nightMode)}
        isWsConnected={isWsConnected}
      />

      {/* Main Content Area */}
      <main style={{ flex: 1, padding: '0 20px 20px', display: 'flex', flexDirection: 'column' }}>
        {activeTab === 'hud' && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative', minHeight: '600px' }}>
            {/* Holographic Canvas Centerpiece */}
            <div style={{ flex: 1, position: 'relative', minHeight: '520px' }}>
              <HolographicHudCanvas state={hudState} nightMode={nightMode} onCoreClick={handleCoreClick} />

              {/* Central Arc Reactor Interactive Overlay */}
              <div
                style={{
                  position: 'absolute',
                  bottom: '16px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  textAlign: 'center',
                  pointerEvents: 'auto',
                }}
              >
                <div
                  className="hud-panel"
                  style={{
                    padding: '8px 20px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '12px',
                    cursor: 'pointer',
                  }}
                  onClick={handleCoreClick}
                >
                  <span style={{ fontSize: '11px', color: 'var(--jarvis-muted)', letterSpacing: '1px' }}>CORE MATRIX:</span>
                  <span style={{ fontSize: '12px', fontWeight: '700', color: brightColor }}>{hudState}</span>
                  <span style={{ fontSize: '10px', color: primaryColor }}>(TAP TO CYCLE)</span>
                </div>
              </div>
            </div>

            {/* Quick Status Bar */}
            <div
              className="hud-panel"
              style={{
                marginTop: '12px',
                padding: '10px 18px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: '12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ color: 'var(--jarvis-muted)' }}>DIRECTIVE STATUS:</span>
                <span className="mono" style={{ color: brightColor }}>{statusNotification}</span>
              </div>
              <div className="mono" style={{ color: 'var(--jarvis-muted)', fontSize: '11px' }}>
                CPU: {telemetry?.cpu?.percent || 0}% | RAM: {telemetry?.memory?.percent || 0}% | PWR: {telemetry?.battery?.percent || 100}%
              </div>
            </div>
          </div>
        )}

        {activeTab === 'system' && <SystemMonitorView telemetry={telemetry} nightMode={nightMode} />}

        {activeTab === 'commands' && (
          <CommandConsoleView
            nightMode={nightMode}
            onCommandExecuted={(res) => setStatusNotification(`Executed: ${res.name}`)}
          />
        )}

        {activeTab === 'voice' && <VoiceInterfaceView nightMode={nightMode} />}

        {activeTab === 'storage' && <StorageView nightMode={nightMode} />}

        {activeTab === 'brain' && <BrainBoundaryView nightMode={nightMode} />}

        {activeTab === 'diagnostics' && <DiagnosticsView nightMode={nightMode} />}
      </main>
    </div>
  );
}
