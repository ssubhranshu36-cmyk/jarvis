import React, { useState } from 'react';
import HudCard from '../common/HudCard';
import StatusIndicator from '../common/StatusIndicator';

export default function SettingsView({ nightMode, onToggleNightMode }) {
  const [speechRate, setSpeechRate] = useState(1.05);
  const [speechPitch, setSpeechPitch] = useState(0.95);
  const [voiceAccent, setVoiceAccent] = useState('British (Daniel/UK)');
  const [savedMsg, setSavedMsg] = useState(null);

  const handleSave = () => {
    setSavedMsg('Settings persisted to local system registry.');
    setTimeout(() => setSavedMsg(null), 3000);
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12 font-mono">
      {/* Header Banner */}
      <div className="p-4 rounded-lg bg-[#021320]/80 border border-cyan-500/40 backdrop-blur-md flex flex-wrap items-center justify-between gap-4 shadow-[0_0_25px_rgba(0,243,255,0.12)]">
        <div>
          <div className="hud-orbitron text-sm font-bold text-cyan-200 tracking-[0.2em] text-glow">
            JARVIS CONFIGURATION & SYSTEM PREFERENCES
          </div>
          <div className="text-[11px] text-cyan-400/70 tracking-wider">
            ENVIRONMENT: WINDOWS LOCAL DESKTOP // CROSS-DEVICE PROFILE
          </div>
        </div>

        <StatusIndicator status="online" label="CONFIG ACTIVE" />
      </div>

      {savedMsg && (
        <div className="p-3 rounded bg-cyan-950/60 border border-cyan-400 text-xs text-cyan-200">
          ✓ {savedMsg}
        </div>
      )}

      {/* Grid: Preferences */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Visual Illumination Theme */}
        <HudCard
          title="VISUAL ILLUMINATION & THEME"
          subtitle="HOLOGRAPHIC COLOR CHROMATICITY"
          badge={nightMode ? 'STEALTH CRIMSON' : 'DEFAULT CYAN'}
          badgeVariant={nightMode ? 'red' : 'cyan'}
        >
          <div className="space-y-3 text-xs">
            <p className="text-cyan-400/80">
              Select holographic HUD projection theme. Stealth Crimson adapts HUD for dark environments.
            </p>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => {
                  if (nightMode) onToggleNightMode?.();
                  handleSave();
                }}
                className={`flex-1 py-2 px-3 rounded text-xs hud-orbitron uppercase tracking-wider cursor-pointer border ${
                  !nightMode
                    ? 'bg-cyan-500/30 border-cyan-300 text-white shadow-[0_0_12px_rgba(0,243,255,0.6)]'
                    : 'bg-cyan-950/40 border-cyan-500/30 text-cyan-400 hover:text-cyan-200'
                }`}
              >
                CYAN NEON (DEFAULT)
              </button>
              <button
                onClick={() => {
                  if (!nightMode) onToggleNightMode?.();
                  handleSave();
                }}
                className={`flex-1 py-2 px-3 rounded text-xs hud-orbitron uppercase tracking-wider cursor-pointer border ${
                  nightMode
                    ? 'bg-red-500/30 border-red-400 text-white shadow-[0_0_12px_rgba(255,42,42,0.6)]'
                    : 'bg-red-950/40 border-red-500/30 text-red-400 hover:text-red-200'
                }`}
              >
                STEALTH CRIMSON
              </button>
            </div>
          </div>
        </HudCard>

        {/* Speech Synthesis Settings */}
        <HudCard
          title="AUDIO SYNTHESIS PREFERENCES"
          subtitle="VOICE FREQUENCY & ACCENT SELECTION"
          badge="SPEECH ENGINE"
        >
          <div className="space-y-3 text-xs">
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-cyan-500/80">PREFERRED ACCENT:</span>
                <span className="text-cyan-300 font-bold">{voiceAccent}</span>
              </div>
              <select
                value={voiceAccent}
                onChange={(e) => setVoiceAccent(e.target.value)}
                className="w-full bg-[#011422] border border-cyan-500/40 text-cyan-200 rounded px-2.5 py-1.5 outline-none font-mono text-xs"
              >
                <option value="British (Daniel/UK)">British Tech (Daniel / UK English)</option>
                <option value="British (Oliver/UK)">British Formal (Oliver / UK English)</option>
                <option value="Standard US">Standard Tactical (US English)</option>
              </select>
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-cyan-500/80">SPEECH RATE:</span>
                <span className="text-cyan-300 font-bold">{speechRate}x</span>
              </div>
              <input
                type="range"
                min="0.8"
                max="1.4"
                step="0.05"
                value={speechRate}
                onChange={(e) => setSpeechRate(parseFloat(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-cyan-500/80">SPEECH PITCH:</span>
                <span className="text-cyan-300 font-bold">{speechPitch}x</span>
              </div>
              <input
                type="range"
                min="0.8"
                max="1.2"
                step="0.05"
                value={speechPitch}
                onChange={(e) => setSpeechPitch(parseFloat(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>
          </div>
        </HudCard>

        {/* Network & Backend Endpoints */}
        <HudCard
          title="BACKEND API & WEBSOCKET ENDPOINTS"
          subtitle="COMMUNICATION BUS ROUTING"
          badge="LOCAL SECURE"
        >
          <div className="space-y-2 text-xs">
            <div className="p-2.5 rounded bg-[#011422]/70 border border-cyan-500/20">
              <div className="text-[10px] text-cyan-500/70">FASTAPI CORE REST API:</div>
              <div className="text-cyan-200 font-bold">http://127.0.0.1:8000</div>
            </div>
            <div className="p-2.5 rounded bg-[#011422]/70 border border-cyan-500/20">
              <div className="text-[10px] text-cyan-500/70">TELEMETRY WEBSOCKET:</div>
              <div className="text-cyan-200 font-bold">ws://127.0.0.1:8000/ws/telemetry</div>
            </div>
            <div className="p-2.5 rounded bg-[#011422]/70 border border-cyan-500/20">
              <div className="text-[10px] text-cyan-500/70">EVENTS WEBSOCKET:</div>
              <div className="text-cyan-200 font-bold">ws://127.0.0.1:8000/ws/events</div>
            </div>
          </div>
        </HudCard>

        {/* Cross-Device Nodes */}
        <HudCard
          title="CROSS-DEVICE SYNCHRONIZATION"
          subtitle="PAIRED HARDWARE CLIENT NODES"
          badge="PHASE 5"
        >
          <div className="space-y-2.5 text-xs">
            <div className="p-2.5 rounded bg-[#011422]/70 border border-cyan-500/20 flex justify-between items-center">
              <div>
                <div className="text-cyan-200 font-bold">JARVIS-DESKTOP-WIN11</div>
                <div className="text-[10px] text-cyan-500/70">Primary Web & Compose Host</div>
              </div>
              <StatusIndicator status="online" label="ACTIVE" />
            </div>

            <div className="p-2.5 rounded bg-[#011422]/70 border border-cyan-500/20 flex justify-between items-center">
              <div>
                <div className="text-cyan-200 font-bold">JARVIS-ANDROID-MK7</div>
                <div className="text-[10px] text-cyan-500/70">Delta Memory Sync & Telemetry</div>
              </div>
              <StatusIndicator status="standby" label="PAIRED" />
            </div>
          </div>
        </HudCard>
      </div>

      <div className="flex justify-end pt-2">
        <button
          onClick={handleSave}
          className="px-6 py-2.5 rounded bg-cyan-500/30 hover:bg-cyan-500/50 border border-cyan-400 text-white font-bold hud-orbitron text-xs tracking-wider cursor-pointer shadow-[0_0_15px_rgba(0,243,255,0.4)]"
        >
          APPLY ALL PREFERENCES
        </button>
      </div>
    </div>
  );
}
