import React, { useState, useEffect } from 'react';
import StitchBackground from './components/StitchBackground';
import StitchTelemetryCorners from './components/StitchTelemetryCorners';
import HolographicHud3D from './components/hologram/HolographicHud3D';
import StitchCommandPanel from './components/StitchCommandPanel';
import StitchNavigationBar from './components/StitchNavigationBar';

import DashboardView from './components/views/DashboardView';
import BrainStudioView from './components/views/BrainStudioView';
import MemoryManagerView from './components/views/MemoryManagerView';
import KnowledgeManagerView from './components/views/KnowledgeManagerView';
import SettingsView from './components/views/SettingsView';
import SystemMonitorView from './components/SystemMonitorView';
import CommandConsoleView from './components/CommandConsoleView';

// Dedicated studios for JARVIS-BRAIN environment
import DatasetStudioView from './components/views/DatasetStudioView';
import TokenizerStudioView from './components/views/TokenizerStudioView';
import ModelStudioView from './components/views/ModelStudioView';
import TrainingStudioView from './components/views/TrainingStudioView';
import EvaluationStudioView from './components/views/EvaluationStudioView';
import CheckpointStudioView from './components/views/CheckpointStudioView';
import ExperimentStudioView from './components/views/ExperimentStudioView';

import { wsService } from './services/websocket';
import { api } from './services/api';

import './styles/stitch.css';

export default function App() {
  const [activeTab, setActiveTab] = useState('hud');
  const [nightMode, setNightMode] = useState(false);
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
    <div className="relative w-screen h-screen overflow-hidden flex flex-col select-none bg-[#01060b]">
      {/* Ambient Visual Layers: CRT Scanlines, Grid Vignette, Volumetric Light Beams */}
      <StitchBackground />

      {/* ======================================================== */}
      {/* 1. PRIMARY VIEW: 3D HOLOGRAPHIC HUD (Default Experience) */}
      {/* ======================================================== */}
      {activeTab === 'hud' && (
        <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
          {/* Top Center Floating Navigation Bar */}
          <div className="absolute top-6 left-1/2 -translate-x-1/2 z-40 max-w-[95%]">
            <StitchNavigationBar
              activeTab={activeTab}
              onSelectTab={setActiveTab}
              isWsConnected={isWsConnected}
              state={hudState}
            />
          </div>

          {/* 4 Peripheral Floating Telemetry Corners */}
          <StitchTelemetryCorners state={hudState} telemetry={telemetry} />

          {/* Centerpiece 3D WebGL Holographic HUD */}
          <HolographicHud3D state={hudState} onCoreClick={handleCoreClick} />

          {/* Bottom Floating Voice & Directive Console */}
          <StitchCommandPanel
            state={hudState}
            onStateChange={setHudState}
            transcript={transcript}
            onTranscriptChange={setTranscript}
          />
        </div>
      )}

      {/* ======================================================== */}
      {/* 2. DEDICATED APPLICATION SECTIONS & DASHBOARD PAGES      */}
      {/* ======================================================== */}
      {activeTab !== 'hud' && (
        <div className="relative z-30 w-full h-full flex flex-col overflow-hidden">
          {/* Sticky High-Tech Navigation Header */}
          <header className="px-6 py-3.5 border-b border-cyan-500/30 bg-[#01101d]/90 backdrop-blur-md flex items-center justify-between gap-4 select-none flex-shrink-0 shadow-[0_0_20px_rgba(0,243,255,0.1)]">
            <div className="flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse" />
              <div>
                <span className="hud-orbitron text-xs font-bold text-cyan-200 tracking-[0.2em] text-glow">
                  J.A.R.V.I.S. // MK-VII
                </span>
                <span className="ml-2 text-[10px] px-2 py-0.5 rounded bg-cyan-950/60 border border-cyan-500/40 text-cyan-300 font-mono uppercase">
                  {activeTab.toUpperCase()}
                </span>
              </div>
            </div>

            {/* Central Navigation Tabs */}
            <div className="hidden md:block">
              <StitchNavigationBar
                activeTab={activeTab}
                onSelectTab={setActiveTab}
                isWsConnected={isWsConnected}
                state={hudState}
              />
            </div>

            {/* Return to 3D HUD Button */}
            <button
              onClick={() => setActiveTab('hud')}
              className="px-3 py-1.5 text-xs hud-orbitron font-bold uppercase tracking-wider text-cyan-200 hover:text-white bg-cyan-950/70 hover:bg-cyan-900 border border-cyan-400/50 hover:border-cyan-300 rounded transition-all cursor-pointer shadow-[0_0_12px_rgba(0,243,255,0.3)] flex items-center gap-1.5"
            >
              <span>← RETURN TO 3D HUD</span>
            </button>
          </header>

          {/* Mobile Navigation bar fallthrough */}
          <div className="md:hidden px-4 py-2 bg-[#010e1a]/95 border-b border-cyan-500/20 overflow-x-auto flex-shrink-0">
            <StitchNavigationBar
              activeTab={activeTab}
              onSelectTab={setActiveTab}
              isWsConnected={isWsConnected}
              state={hudState}
            />
          </div>

          {/* Main Scrollable Content Area */}
          <main className="flex-1 overflow-y-auto px-6 py-6">
            {activeTab === 'dashboard' && (
              <DashboardView
                telemetry={telemetry}
                isWsConnected={isWsConnected}
                onNavigate={setActiveTab}
              />
            )}

            {activeTab === 'brain' && <BrainStudioView />}

            {activeTab === 'memory' && <MemoryManagerView />}

            {activeTab === 'knowledge' && <KnowledgeManagerView />}

            {activeTab === 'system' && (
              <div className="max-w-6xl mx-auto">
                <SystemMonitorView telemetry={telemetry} nightMode={nightMode} />
              </div>
            )}

            {activeTab === 'commands' && (
              <div className="max-w-5xl mx-auto">
                <CommandConsoleView
                  nightMode={nightMode}
                  onCommandExecuted={(res) => {
                    setTranscript(`Executed: ${res.name}`);
                    setHudState('EXECUTING');
                    setTimeout(() => setHudState('IDLE'), 2000);
                  }}
                />
              </div>
            )}

            {activeTab === 'settings' && (
              <SettingsView
                nightMode={nightMode}
                onToggleNightMode={() => setNightMode(!nightMode)}
              />
            )}

            {activeTab === 'datasets' && <DatasetStudioView />}
            {activeTab === 'tokenizer' && <TokenizerStudioView />}
            {activeTab === 'model' && <ModelStudioView />}
            {activeTab === 'training' && <TrainingStudioView />}
            {activeTab === 'evaluation' && <EvaluationStudioView />}
            {activeTab === 'checkpoints' && <CheckpointStudioView />}
            {activeTab === 'experiments' && <ExperimentStudioView />}
          </main>
        </div>
      )}
    </div>
  );
}
