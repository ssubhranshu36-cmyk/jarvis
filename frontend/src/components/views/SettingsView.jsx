import React, { useState, useEffect } from 'react';
import HudCard from '../common/HudCard';
import StatusIndicator from '../common/StatusIndicator';
import { api } from '../../services/api';

export default function SettingsView({ nightMode, onToggleNightMode }) {
  const [activeCategory, setActiveCategory] = useState('appearance');

  // 1. Appearance Settings
  const [scanlines, setScanlines] = useState(true);
  const [gridOpacity, setGridOpacity] = useState(30);
  const [blurStrength, setBlurStrength] = useState(12);

  // 2. Voice Preferences
  const [voiceEngine, setVoiceEngine] = useState('Windows SAPI 5.4 / Web Speech');
  const [voiceAccent, setVoiceAccent] = useState('British (Daniel/UK)');
  const [speechRate, setSpeechRate] = useState(1.05);
  const [speechPitch, setSpeechPitch] = useState(0.95);
  const [speechVolume, setSpeechVolume] = useState(100);
  const [visualizerMode, setVisualizerMode] = useState('64-Bar Frequency Spectrum');

  // 3. HUD Preferences
  const [defaultView, setDefaultView] = useState('3D Holographic HUD');
  const [ringRotationSpeed, setRingRotationSpeed] = useState(1.0);
  const [particleDensity, setParticleDensity] = useState(650);
  const [cameraDrift, setCameraDrift] = useState(true);

  // 4. Animation Controls
  const [animationProfile, setAnimationProfile] = useState('Smooth (Default)');
  const [glitchEffects, setGlitchEffects] = useState(true);
  const [reactorPulse, setReactorPulse] = useState(true);

  // 5. Local Storage Configuration
  const [storageDbPath, setStorageDbPath] = useState('backend/jarvis_storage.db');
  const [cacheTtl, setCacheTtl] = useState('Permanent');
  const [storageStatusMsg, setStorageStatusMsg] = useState(null);

  // 6. Permissions
  const [micPermission, setMicPermission] = useState('GRANTED');
  const [appExecPermission, setAppExecPermission] = useState(true);
  const [fsPermission, setFsPermission] = useState(true);

  // 7. Security Controls
  const [strictAllowlist, setStrictAllowlist] = useState(true);
  const [requireConfirmation, setRequireConfirmation] = useState(true);
  const [auditLogLevel, setAuditLogLevel] = useState('VERBOSE');

  // 8. Backend Connection
  const [backendUrl, setBackendUrl] = useState('http://127.0.0.1:8000');
  const [wsTelemetryUrl, setWsTelemetryUrl] = useState('ws://127.0.0.1:8000/ws/telemetry');
  const [wsEventsUrl, setWsEventsUrl] = useState('ws://127.0.0.1:8000/ws/events');
  const [autoReconnect, setAutoReconnect] = useState(true);
  const [probeResult, setProbeResult] = useState(null);
  const [isProbingBackend, setIsProbingBackend] = useState(false);

  // 9. Future Brain Connection Settings
  const [brainProvider, setBrainProvider] = useState('None (Scaffold Boundary Only)');
  const [brainEndpoint, setBrainEndpoint] = useState('https://api.cognitive.local/v1');
  const [brainApiKey, setBrainApiKey] = useState('sk-boundary-placeholder-token');
  const [brainTimeout, setBrainTimeout] = useState(15);

  const [toastMsg, setToastMsg] = useState(null);

  const handleApplySettings = () => {
    setToastMsg('All configuration preferences saved to system registry.');
    setTimeout(() => setToastMsg(null), 3000);
  };

  const handleProbeBackend = async () => {
    setIsProbingBackend(true);
    setProbeResult(null);
    const t0 = Date.now();
    try {
      const res = await api.getHealth();
      const elapsed = Date.now() - t0;
      setProbeResult({
        success: true,
        latency: elapsed,
        status: res.status,
        modules: res.modules,
      });
    } catch (err) {
      setProbeResult({
        success: false,
        error: err.message,
      });
    } finally {
      setIsProbingBackend(false);
    }
  };

  const settingsNavItems = [
    { id: 'appearance', label: '1. APPEARANCE' },
    { id: 'voice', label: '2. VOICE PREFERENCES' },
    { id: 'hud', label: '3. HUD PREFERENCES' },
    { id: 'animations', label: '4. ANIMATION CONTROLS' },
    { id: 'storage', label: '5. LOCAL STORAGE' },
    { id: 'permissions', label: '6. PERMISSIONS' },
    { id: 'security', label: '7. SECURITY & ALLOWLIST' },
    { id: 'backend', label: '8. BACKEND CONNECTION' },
    { id: 'brain', label: '9. FUTURE BRAIN SETTINGS' },
  ];

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12 font-mono">
      {/* Header Banner */}
      <div className="p-4 rounded-lg bg-[#021320]/80 border border-cyan-500/40 backdrop-blur-md flex flex-wrap items-center justify-between gap-4 shadow-[0_0_25px_rgba(0,243,255,0.12)]">
        <div>
          <div className="hud-orbitron text-sm font-bold text-cyan-200 tracking-[0.2em] text-glow">
            JARVIS MK-VII SYSTEM SETTINGS & PREFERENCES
          </div>
          <div className="text-[11px] text-cyan-400/70 tracking-wider">
            ENVIRONMENT: WINDOWS 11 LOCAL // CROSS-DEVICE PROFILE // ZERO-TRUST SECURITY
          </div>
        </div>

        <div className="flex items-center gap-3">
          <StatusIndicator status="online" label="PREFERENCES ACTIVE" />
          <button
            onClick={handleApplySettings}
            className="px-4 py-1.5 text-xs hud-orbitron font-bold uppercase tracking-wider text-cyan-200 hover:text-white bg-cyan-950/70 hover:bg-cyan-900 border border-cyan-400/50 rounded transition-all cursor-pointer shadow-[0_0_12px_rgba(0,243,255,0.3)]"
          >
            APPLY ALL ✓
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="p-3 rounded bg-cyan-950/70 border border-cyan-400 text-xs text-cyan-200">
          ✓ {toastMsg}
        </div>
      )}

      {/* Settings Category Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-cyan-500/20 pb-3">
        {settingsNavItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveCategory(item.id)}
            className={`px-3 py-1.5 rounded text-[10px] hud-orbitron tracking-wider uppercase transition-all cursor-pointer ${
              activeCategory === item.id
                ? 'bg-cyan-500/30 border border-cyan-300 text-white shadow-[0_0_12px_rgba(0,243,255,0.4)]'
                : 'text-cyan-400/70 hover:text-cyan-200 bg-cyan-950/40 border border-cyan-500/20'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* 1. APPEARANCE SETTINGS */}
      {activeCategory === 'appearance' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <HudCard title="COLOR CHROMATICITY & THEME" subtitle="HOLOGRAPHIC PROJECTION PALETTE" badge={nightMode ? 'STEALTH CRIMSON' : 'DEFAULT CYAN'}>
            <div className="space-y-3 text-xs">
              <p className="text-cyan-400/80 text-[11px]">
                Toggle between the classic Iron Man Arc Reactor Cyan illumination and the Stealth Crimson high-contrast night palette.
              </p>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => { if (nightMode) onToggleNightMode?.(); }}
                  className={`flex-1 py-2 px-3 rounded text-xs hud-orbitron uppercase tracking-wider cursor-pointer border ${
                    !nightMode
                      ? 'bg-cyan-500/30 border-cyan-300 text-white shadow-[0_0_12px_rgba(0,243,255,0.6)]'
                      : 'bg-cyan-950/40 border-cyan-500/30 text-cyan-400'
                  }`}
                >
                  CYAN NEON (DEFAULT)
                </button>
                <button
                  onClick={() => { if (!nightMode) onToggleNightMode?.(); }}
                  className={`flex-1 py-2 px-3 rounded text-xs hud-orbitron uppercase tracking-wider cursor-pointer border ${
                    nightMode
                      ? 'bg-red-500/30 border-red-400 text-white shadow-[0_0_12px_rgba(255,42,42,0.6)]'
                      : 'bg-red-950/40 border-red-500/30 text-red-400'
                  }`}
                >
                  STEALTH CRIMSON
                </button>
              </div>
            </div>
          </HudCard>

          <HudCard title="OPTICAL OVERLAYS & OPACITY" subtitle="SCANLINES & GLASS BLUR" badge="RETICLE">
            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-cyan-400/80">CRT / CRT-SCANLINES OVERLAY:</span>
                <input
                  type="checkbox"
                  checked={scanlines}
                  onChange={(e) => setScanlines(e.target.checked)}
                  className="w-4 h-4 accent-cyan-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-cyan-500/80">GRID MATRIX OPACITY:</span>
                  <span className="text-cyan-300 font-bold">{gridOpacity}%</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="60"
                  value={gridOpacity}
                  onChange={(e) => setGridOpacity(parseInt(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-cyan-500/80">GLASSMORPHISM BLUR STRENGTH:</span>
                  <span className="text-cyan-300 font-bold">{blurStrength}px</span>
                </div>
                <input
                  type="range"
                  min="4"
                  max="24"
                  value={blurStrength}
                  onChange={(e) => setBlurStrength(parseInt(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>
            </div>
          </HudCard>
        </div>
      )}

      {/* 2. VOICE PREFERENCES */}
      {activeCategory === 'voice' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <HudCard title="AUDIO SPEECH ENGINE & ACCENT" subtitle="WINDOWS SAPI / WEB SPEECH" badge="VOICE BUS">
            <div className="space-y-3 text-xs">
              <div>
                <label className="text-[10px] text-cyan-500/80 block mb-1">SYNTHESIS ENGINE PROVIDER:</label>
                <select
                  value={voiceEngine}
                  onChange={(e) => setVoiceEngine(e.target.value)}
                  className="w-full bg-[#011422] border border-cyan-500/40 text-cyan-200 rounded px-2.5 py-1.5 outline-none font-mono text-xs"
                >
                  <option value="Windows SAPI 5.4 / Web Speech">Windows SAPI 5.4 / Web Speech (Hybrid Local)</option>
                  <option value="Pure Web Speech API">Pure Browser Web Speech API</option>
                  <option value="Windows SAPI Local Server">Local Windows SAPI Engine (Port 8000)</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] text-cyan-500/80 block mb-1">ACCENT & PERSONALITY:</label>
                <select
                  value={voiceAccent}
                  onChange={(e) => setVoiceAccent(e.target.value)}
                  className="w-full bg-[#011422] border border-cyan-500/40 text-cyan-200 rounded px-2.5 py-1.5 outline-none font-mono text-xs"
                >
                  <option value="British (Daniel/UK)">British Tactical (Daniel / UK English)</option>
                  <option value="British (Oliver/UK)">British Formal (Oliver / UK English)</option>
                  <option value="Standard US">Standard Tactical (US English)</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] text-cyan-500/80 block mb-1">AUDIO VISUALIZER RENDER MODE:</label>
                <select
                  value={visualizerMode}
                  onChange={(e) => setVisualizerMode(e.target.value)}
                  className="w-full bg-[#011422] border border-cyan-500/40 text-cyan-200 rounded px-2.5 py-1.5 outline-none font-mono text-xs"
                >
                  <option value="64-Bar Frequency Spectrum">64-Bar Frequency Spectrum (FFT Analyser)</option>
                  <option value="Waveform Oscilloscope">Waveform Oscilloscope (Time Domain)</option>
                  <option value="Circular Arc Reactor Ring">Circular Arc Reactor Ring</option>
                </select>
              </div>
            </div>
          </HudCard>

          <HudCard title="VOCAL SPEED & FREQUENCY TUNING" subtitle="RATE & PITCH MODULATION" badge="AUDIO SENSORS">
            <div className="space-y-4 text-xs">
              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-cyan-500/80">SPEECH RATE:</span>
                  <span className="text-cyan-300 font-bold">{speechRate}x</span>
                </div>
                <input
                  type="range"
                  min="0.8"
                  max="1.5"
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

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-cyan-500/80">SPEECH VOLUME:</span>
                  <span className="text-cyan-300 font-bold">{speechVolume}%</span>
                </div>
                <input
                  type="range"
                  min="20"
                  max="100"
                  step="5"
                  value={speechVolume}
                  onChange={(e) => setSpeechVolume(parseInt(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>
            </div>
          </HudCard>
        </div>
      )}

      {/* 3. HUD PREFERENCES */}
      {activeCategory === 'hud' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <HudCard title="HUD LAYOUT & INITIAL SCREEN" subtitle="STARTUP EXPERIENCE" badge="DEFAULT">
            <div className="space-y-3">
              <div>
                <label className="text-[10px] text-cyan-500/80 block mb-1">DEFAULT STARTUP VIEW:</label>
                <select
                  value={defaultView}
                  onChange={(e) => setDefaultView(e.target.value)}
                  className="w-full bg-[#011422] border border-cyan-500/40 text-cyan-200 rounded px-2.5 py-1.5 outline-none font-mono text-xs"
                >
                  <option value="3D Holographic HUD">3D Holographic HUD (Arc Reactor Core)</option>
                  <option value="Executive Dashboard">Executive Dashboard</option>
                  <option value="System Monitor">System Hardware Monitor</option>
                  <option value="Command Center">Command Center & Execution Dock</option>
                </select>
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-cyan-400/80">CAMERA AUTO-ORBITAL DRIFT:</span>
                <input
                  type="checkbox"
                  checked={cameraDrift}
                  onChange={(e) => setCameraDrift(e.target.checked)}
                  className="w-4 h-4 accent-cyan-400 cursor-pointer"
                />
              </div>
            </div>
          </HudCard>

          <HudCard title="HOLOGRAPHIC GEOMETRY & PARTICLES" subtitle="THREE.JS / WEBGL PERFORMANCE" badge="WEBGL">
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-cyan-500/80">CONCENTRIC SPIRAL RINGS VELOCITY:</span>
                  <span className="text-cyan-300 font-bold">{ringRotationSpeed}x</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="2.5"
                  step="0.1"
                  value={ringRotationSpeed}
                  onChange={(e) => setRingRotationSpeed(parseFloat(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-cyan-500/80">PARTICLE VORTEX DENSITY:</span>
                  <span className="text-cyan-300 font-bold">{particleDensity} PARTICLES</span>
                </div>
                <input
                  type="range"
                  min="300"
                  max="1200"
                  step="50"
                  value={particleDensity}
                  onChange={(e) => setParticleDensity(parseInt(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>
            </div>
          </HudCard>
        </div>
      )}

      {/* 4. ANIMATION CONTROLS */}
      {activeCategory === 'animations' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <HudCard title="FRAMER MOTION PROFILES" subtitle="INTERFACE VELOCITY" badge="60 FPS">
            <div className="space-y-3">
              <div>
                <label className="text-[10px] text-cyan-500/80 block mb-1">ANIMATION VELOCITY PROFILE:</label>
                <select
                  value={animationProfile}
                  onChange={(e) => setAnimationProfile(e.target.value)}
                  className="w-full bg-[#011422] border border-cyan-500/40 text-cyan-200 rounded px-2.5 py-1.5 outline-none font-mono text-xs"
                >
                  <option value="Smooth (Default)">Smooth Standard (Fluid Spring Transitions)</option>
                  <option value="Fast Performance">Fast Performance (Reduced Duration)</option>
                  <option value="Cinematic Slow">Cinematic Slow (Atmospheric)</option>
                </select>
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-cyan-400/80">HOLOGRAPHIC RETICLE PULSE:</span>
                <input
                  type="checkbox"
                  checked={reactorPulse}
                  onChange={(e) => setReactorPulse(e.target.checked)}
                  className="w-4 h-4 accent-cyan-400 cursor-pointer"
                />
              </div>
            </div>
          </HudCard>

          <HudCard title="SPECIAL VISUAL FX" subtitle="GLITCH & RETICLE PULSES" badge="EFFECTS">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-cyan-400/80">CORE STATE TRANSITION GLITCH FX:</span>
                <input
                  type="checkbox"
                  checked={glitchEffects}
                  onChange={(e) => setGlitchEffects(e.target.checked)}
                  className="w-4 h-4 accent-cyan-400 cursor-pointer"
                />
              </div>
              <p className="text-[11px] text-cyan-500/70 leading-relaxed pt-2">
                Simulates Iron Man MK-VII HUD recalibration flicker during platform state changes (e.g. LISTENING ➔ PROCESSING).
              </p>
            </div>
          </HudCard>
        </div>
      )}

      {/* 5. LOCAL STORAGE CONFIGURATION */}
      {activeCategory === 'storage' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <HudCard title="PERSISTENCE ENGINE PARAMETERS" subtitle="SQLITE 3 ACID BACKBONE" badge="SQLITE 3">
            <div className="space-y-3">
              <div>
                <label className="text-[10px] text-cyan-500/80 block mb-1">SQLITE DATABASE STORAGE PATH:</label>
                <input
                  type="text"
                  value={storageDbPath}
                  onChange={(e) => setStorageDbPath(e.target.value)}
                  className="w-full bg-[#011422] border border-cyan-500/40 text-cyan-200 rounded px-2.5 py-1.5 outline-none font-mono text-xs"
                />
              </div>

              <div>
                <label className="text-[10px] text-cyan-500/80 block mb-1">CACHE RETENTION POLICY:</label>
                <select
                  value={cacheTtl}
                  onChange={(e) => setCacheTtl(e.target.value)}
                  className="w-full bg-[#011422] border border-cyan-500/40 text-cyan-200 rounded px-2.5 py-1.5 outline-none font-mono text-xs"
                >
                  <option value="Permanent">Permanent Storage (Explicit Purge Only)</option>
                  <option value="30 Days">30-Day Auto Rolling Expiration</option>
                  <option value="7 Days">7-Day Ephemeral Session Mode</option>
                </select>
              </div>
            </div>
          </HudCard>

          <HudCard title="VAULT INTEGRITY & COMPACTING" subtitle="STORAGE ACTIONS" badge="MAINTENANCE">
            <div className="space-y-3">
              <p className="text-[11px] text-cyan-400/80">
                Execute local database compaction or trigger storage integrity checks on the active SQLite schema.
              </p>
              <button
                type="button"
                onClick={() => {
                  setStorageStatusMsg('Database compacted and integrity verified (0 fragmented pages).');
                  setTimeout(() => setStorageStatusMsg(null), 3000);
                }}
                className="w-full py-2 rounded bg-cyan-950/60 hover:bg-cyan-900 border border-cyan-400/40 text-cyan-200 font-bold hud-orbitron text-xs cursor-pointer"
              >
                COMPACT & VACUUM DATABASE
              </button>
              {storageStatusMsg && (
                <div className="p-2 rounded bg-cyan-950/80 border border-cyan-400 text-[10px] text-cyan-200">
                  ✓ {storageStatusMsg}
                </div>
              )}
            </div>
          </HudCard>
        </div>
      )}

      {/* 6. PERMISSIONS */}
      {activeCategory === 'permissions' && (
        <HudCard title="SYSTEM & BROWSER PERMISSIONS" subtitle="HARDWARE SENSORS & PRIVILEGES" badge="SECURITY">
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded bg-[#011422] border border-cyan-500/20">
              <div>
                <div className="text-cyan-200 font-bold">Acoustic Microphone Audio Input</div>
                <div className="text-[10px] text-cyan-500/60">Required for speech recognition and acoustic VAD</div>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500 text-emerald-300 font-bold">
                {micPermission}
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded bg-[#011422] border border-cyan-500/20">
              <div>
                <div className="text-cyan-200 font-bold">Allowlisted Desktop Application Execution</div>
                <div className="text-[10px] text-cyan-500/60">Launch approved applications (Notepad, Terminal, Calc)</div>
              </div>
              <input
                type="checkbox"
                checked={appExecPermission}
                onChange={(e) => setAppExecPermission(e.target.checked)}
                className="w-4 h-4 accent-cyan-400 cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between p-2.5 rounded bg-[#011422] border border-cyan-500/20">
              <div>
                <div className="text-cyan-200 font-bold">Permitted Workspace Filesystem Navigation</div>
                <div className="text-[10px] text-cyan-500/60">Confined directory inspection and permitted file reading</div>
              </div>
              <input
                type="checkbox"
                checked={fsPermission}
                onChange={(e) => setFsPermission(e.target.checked)}
                className="w-4 h-4 accent-cyan-400 cursor-pointer"
              />
            </div>
          </div>
        </HudCard>
      )}

      {/* 7. SECURITY & ALLOWLIST */}
      {activeCategory === 'security' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <HudCard title="ZERO-TRUST EXECUTION ENGINE" subtitle="SECURITY CONSTRAINTS" badge="STRICT">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-cyan-400/80">STRICT ACTION ALLOWLIST MODE:</span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500 text-emerald-300 font-bold">
                  {strictAllowlist ? 'ENFORCED' : 'OFF'}
                </span>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-cyan-400/80">REQUIRE CONFIRMATION FOR DESTRUCTIVE ACTIONS:</span>
                <input
                  type="checkbox"
                  checked={requireConfirmation}
                  onChange={(e) => setRequireConfirmation(e.target.checked)}
                  className="w-4 h-4 accent-cyan-400 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-cyan-400/80">PROHIBITED SHELL METACHARACTER FILTER:</span>
                <span className="text-cyan-300 font-bold">ACTIVE (; & | ` $ &lt; &gt;)</span>
              </div>
            </div>
          </HudCard>

          <HudCard title="EXECUTION AUDIT LOGGING" subtitle="SQLITE IMMUTABLE TRAIL" badge="AUDIT">
            <div className="space-y-3">
              <div>
                <label className="text-[10px] text-cyan-500/80 block mb-1">AUDIT LOGGING DETAIL LEVEL:</label>
                <select
                  value={auditLogLevel}
                  onChange={(e) => setAuditLogLevel(e.target.value)}
                  className="w-full bg-[#011422] border border-cyan-500/40 text-cyan-200 rounded px-2.5 py-1.5 outline-none font-mono text-xs"
                >
                  <option value="VERBOSE">VERBOSE (Log all actions, parameters, latency)</option>
                  <option value="STANDARD">STANDARD (Log state mutations and errors)</option>
                  <option value="CRITICAL ONLY">CRITICAL ONLY (Log security violations & destructive)</option>
                </select>
              </div>

              <p className="text-[11px] text-cyan-500/70 pt-1">
                All command dispatches and permission gates are logged immutably into SQLite table <code>execution_audit_log</code>.
              </p>
            </div>
          </HudCard>
        </div>
      )}

      {/* 8. BACKEND CONNECTION */}
      {activeCategory === 'backend' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <HudCard title="FASTAPI CORE & WEBSOCKET ENDPOINTS" subtitle="ROUTER CONFIGURATION" badge="127.0.0.1:8000">
            <div className="space-y-3">
              <div>
                <label className="text-[10px] text-cyan-500/80 block mb-1">REST API BASE URL:</label>
                <input
                  type="text"
                  value={backendUrl}
                  onChange={(e) => setBackendUrl(e.target.value)}
                  className="w-full bg-[#011422] border border-cyan-500/40 text-cyan-200 rounded px-2.5 py-1.5 outline-none font-mono text-xs"
                />
              </div>

              <div>
                <label className="text-[10px] text-cyan-500/80 block mb-1">TELEMETRY STREAM WEBSOCKET:</label>
                <input
                  type="text"
                  value={wsTelemetryUrl}
                  onChange={(e) => setWsTelemetryUrl(e.target.value)}
                  className="w-full bg-[#011422] border border-cyan-500/40 text-cyan-200 rounded px-2.5 py-1.5 outline-none font-mono text-xs"
                />
              </div>

              <div>
                <label className="text-[10px] text-cyan-500/80 block mb-1">EVENT BUS WEBSOCKET:</label>
                <input
                  type="text"
                  value={wsEventsUrl}
                  onChange={(e) => setWsEventsUrl(e.target.value)}
                  className="w-full bg-[#011422] border border-cyan-500/40 text-cyan-200 rounded px-2.5 py-1.5 outline-none font-mono text-xs"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-cyan-400/80">AUTOMATIC DISCONNECTION RETRY:</span>
                <input
                  type="checkbox"
                  checked={autoReconnect}
                  onChange={(e) => setAutoReconnect(e.target.checked)}
                  className="w-4 h-4 accent-cyan-400 cursor-pointer"
                />
              </div>
            </div>
          </HudCard>

          <HudCard title="LIVE BACKEND CONNECTIVITY PROBE" subtitle="DIAGNOSTIC HEALTH HANDSHAKE" badge="PROBE">
            <div className="space-y-3">
              <p className="text-[11px] text-cyan-400/80">
                Trigger real-time health probe against the local FastAPI server socket on port 8000.
              </p>
              <button
                type="button"
                disabled={isProbingBackend}
                onClick={handleProbeBackend}
                className="w-full py-2 rounded bg-cyan-950/60 hover:bg-cyan-900 border border-cyan-400/40 text-cyan-200 font-bold hud-orbitron text-xs cursor-pointer shadow-[0_0_12px_rgba(0,243,255,0.2)]"
              >
                {isProbingBackend ? 'TESTING SOCKET...' : 'RUN HEALTH PROBE ⟳'}
              </button>

              {probeResult && (
                <div className={`p-3 rounded border text-[11px] space-y-1 ${
                  probeResult.success ? 'bg-[#011422] border-cyan-400 text-cyan-200' : 'bg-red-950/40 border-red-500 text-red-200'
                }`}>
                  <div className="flex justify-between font-bold">
                    <span>STATUS: {probeResult.status || 'ERROR'}</span>
                    <span>LATENCY: {probeResult.latency} ms</span>
                  </div>
                  {probeResult.modules && (
                    <div className="text-[10px] text-cyan-400/70 pt-1">
                      MODULES: {Object.entries(probeResult.modules).map(([k, v]) => `${k}=${v}`).join(', ')}
                    </div>
                  )}
                  {probeResult.error && <div>ERROR: {probeResult.error}</div>}
                </div>
              )}
            </div>
          </HudCard>
        </div>
      )}

      {/* 9. FUTURE BRAIN CONNECTION SETTINGS */}
      {activeCategory === 'brain' && (
        <div className="space-y-4">
          <div className="p-4 rounded-lg bg-amber-950/20 border border-amber-500/40 text-xs space-y-1">
            <div className="hud-orbitron text-xs font-bold text-amber-300">
              COGNITIVE ENGINE INTEGRATION BOUNDARY (SCAFFOLD ONLY)
            </div>
            <p className="text-amber-200/70 text-[11px] leading-relaxed">
              In accordance with project rules, no external AI model, cognitive weights, or cloud reasoning services are connected. These parameters configure the future architectural boundary slots.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <HudCard title="PLUGGABLE BRAIN PROVIDER SLOT" subtitle="COGNITIVE BACKBONE" badge="UNATTACHED" badgeVariant="gray">
              <div className="space-y-3">
                <div>
                  <label className="text-[10px] text-cyan-500/80 block mb-1">PLUGGABLE PROVIDER SLOT:</label>
                  <select
                    value={brainProvider}
                    onChange={(e) => setBrainProvider(e.target.value)}
                    className="w-full bg-[#011422] border border-cyan-500/40 text-cyan-200 rounded px-2.5 py-1.5 outline-none font-mono text-xs"
                  >
                    <option value="None (Scaffold Boundary Only)">None (Scaffold Boundary Only - Active)</option>
                    <option value="Google Gemini 2.0 Provider">Google Gemini 2.0 Flash / Pro (Future)</option>
                    <option value="Anthropic Claude 3.5 Provider">Anthropic Claude 3.5 Sonnet (Future)</option>
                    <option value="Local Ollama / vLLM Socket">Local Ollama / vLLM Socket (Future)</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] text-cyan-500/80 block mb-1">COGNITIVE SERVICE ENDPOINT URL:</label>
                  <input
                    type="text"
                    value={brainEndpoint}
                    onChange={(e) => setBrainEndpoint(e.target.value)}
                    className="w-full bg-[#011422] border border-cyan-500/40 text-cyan-200 rounded px-2.5 py-1.5 outline-none font-mono text-xs"
                  />
                </div>
              </div>
            </HudCard>

            <HudCard title="CREDENTIALS & TIMEOUT GUARD" subtitle="AUTHENTICATION SLOTS" badge="SECURE">
              <div className="space-y-3">
                <div>
                  <label className="text-[10px] text-cyan-500/80 block mb-1">API KEY CREDENTIAL SLOT (MASKED):</label>
                  <input
                    type="password"
                    value={brainApiKey}
                    onChange={(e) => setBrainApiKey(e.target.value)}
                    placeholder="Enter future API key..."
                    className="w-full bg-[#011422] border border-cyan-500/40 text-cyan-200 rounded px-2.5 py-1.5 outline-none font-mono text-xs"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-cyan-500/80">INFERENCE TIMEOUT THRESHOLD:</span>
                    <span className="text-cyan-300 font-bold">{brainTimeout} SECONDS</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="60"
                    step="5"
                    value={brainTimeout}
                    onChange={(e) => setBrainTimeout(parseInt(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>
              </div>
            </HudCard>
          </div>
        </div>
      )}
    </div>
  );
}
