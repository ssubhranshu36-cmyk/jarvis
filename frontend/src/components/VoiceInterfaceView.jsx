import React, { useState, useEffect } from 'react';
import HudCard from './common/HudCard';
import StatusIndicator from './common/StatusIndicator';
import VoiceWaveformVisualizer from './voice/VoiceWaveformVisualizer';
import { voiceManager } from '../services/voice/voiceManager';
import { VOICE_STATE } from '../services/voice/voiceTypes';

export default function VoiceInterfaceView({ nightMode }) {
  const [voiceState, setVoiceState] = useState(voiceManager.state);
  const [interimText, setInterimText] = useState('');
  const [currentText, setCurrentText] = useState('');
  const [history, setHistory] = useState(voiceManager.transcriptionHistory);
  const [permission, setPermission] = useState(voiceManager.permissionState);
  const [voices, setVoices] = useState([]);
  const [testText, setTestText] = useState('JARVIS MK-VII voice synthesis engine operational and receptive.');

  // Config state
  const [config, setConfig] = useState(voiceManager.config);

  useEffect(() => {
    // Sync initial voices
    setVoices(voiceManager.getVoices());

    // Subscribe to voiceManager events
    const unsubscribe = voiceManager.subscribe((event) => {
      switch (event.type) {
        case 'STATE_CHANGED':
          setVoiceState(event.state);
          break;
        case 'INTERIM_TRANSCRIPT':
          setInterimText(event.transcript);
          break;
        case 'DIRECTIVE_PROCESSING':
          setCurrentText(event.text);
          setInterimText('');
          break;
        case 'HISTORY_UPDATED':
          setHistory([...event.history]);
          break;
        case 'PERMISSION_CHANGED':
          setPermission(event.state);
          break;
        case 'CONFIG_UPDATED':
          setConfig({ ...event.config });
          break;
        default:
          break;
      }
    });

    // Voice loaded event
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = () => {
        setVoices(voiceManager.getVoices());
      };
    }

    return () => unsubscribe();
  }, []);

  const handleMicToggle = () => {
    voiceManager.toggleMicrophone();
  };

  const handleSpeakTest = (text) => {
    const textToSpeak = text || testText;
    if (!textToSpeak.trim()) return;
    voiceManager.speak(textToSpeak);
  };

  const handleConfigChange = (key, val) => {
    const updated = { [key]: val };
    setConfig((prev) => ({ ...prev, ...updated }));
    voiceManager.updateConfig(updated);
  };

  const isListening = voiceState === VOICE_STATE.LISTENING;
  const isSpeaking = voiceState === VOICE_STATE.SPEAKING;

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12 font-mono">
      {/* Header Banner & Permission State */}
      <div className="p-4 rounded-lg bg-[#021320]/80 border border-cyan-500/40 backdrop-blur-md flex flex-wrap items-center justify-between gap-4 shadow-[0_0_25px_rgba(0,243,255,0.15)]">
        <div>
          <div className="hud-orbitron text-sm font-bold text-cyan-200 tracking-[0.2em] text-glow">
            AUDIO BUS & VOICE INTERACTION INFRASTRUCTURE
          </div>
          <div className="text-[11px] text-cyan-400/70 tracking-wider">
            PIPELINE: WEBSPEECH API + WINDOWS SAPI // REAL-TIME VAD // BRAIN BOUNDARY
          </div>
        </div>

        <div className="flex items-center gap-3">
          <StatusIndicator
            status={isListening ? 'active' : isSpeaking ? 'online' : 'standby'}
            label={`VOICE STATE: ${voiceState}`}
          />
          <span
            className={`text-[10px] px-2 py-0.5 rounded border uppercase font-mono ${
              permission === 'granted'
                ? 'bg-cyan-950/60 border-cyan-400/50 text-cyan-300'
                : permission === 'denied'
                ? 'bg-red-950/60 border-red-500/50 text-red-300'
                : 'bg-amber-950/60 border-amber-500/50 text-amber-300'
            }`}
          >
            MIC PERMISSION: {permission.toUpperCase()}
          </span>
        </div>
      </div>

      {permission === 'denied' && (
        <div className="p-3 rounded bg-red-950/40 border border-red-500 text-xs text-red-200 flex items-center justify-between">
          <span>
            ⚠️ Microphone permission was blocked or denied by your browser. Please allow microphone access in browser address bar permissions to enable live voice input.
          </span>
        </div>
      )}

      {/* Grid 1: Voice Visualizer & Live Mic Activation */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Microphone Controller */}
        <HudCard
          title="MICROPHONE CONTROLLER"
          subtitle="SPEECH-TO-TEXT ACTIVATION"
          badge={isListening ? 'RECORDING' : 'MUTED'}
          badgeVariant={isListening ? 'cyan' : 'gray'}
          className="lg:col-span-1 flex flex-col justify-between"
        >
          <div className="flex flex-col items-center justify-center py-4 space-y-4">
            <button
              onClick={handleMicToggle}
              className={`group relative flex items-center justify-center w-20 h-20 rounded-full border transition-all duration-300 cursor-pointer shadow-[0_0_20px_rgba(0,243,255,0.3)] active:scale-95 ${
                isListening
                  ? 'bg-gradient-to-b from-cyan-900 to-cyan-950 border-cyan-300 shadow-[0_0_35px_#00f3ff]'
                  : 'bg-gradient-to-b from-[#021c2e] to-[#010e18] border-cyan-500/50 hover:border-cyan-300'
              }`}
            >
              <div
                className={`absolute inset-1 rounded-full border border-dashed border-cyan-400/40 ${
                  isListening ? 'animate-spin' : 'group-hover:rotate-180'
                } transition-transform duration-1000`}
              />
              {isListening && (
                <div className="absolute -inset-2 rounded-full border border-cyan-400 animate-ping" />
              )}
              <svg
                className={`w-8 h-8 transition-transform group-hover:scale-110 ${
                  isListening ? 'text-white drop-shadow-[0_0_12px_#00f3ff]' : 'text-cyan-300'
                }`}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3z"
                />
              </svg>
            </button>

            <div className="text-center space-y-1">
              <div className="hud-orbitron text-xs font-bold text-cyan-200">
                {isListening ? 'LISTENING // SPEAK NOW' : 'MICROPHONE MUTED'}
              </div>
              <p className="text-[10px] text-cyan-500/70">
                Click to toggle acoustic input buffer
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-cyan-500/20 text-xs flex justify-between text-cyan-500/80">
            <span>RECOGNITION ENGINE:</span>
            <span className="text-cyan-300 font-bold">WebSpeech API (en-US)</span>
          </div>
        </HudCard>

        {/* Real-time Waveform Spectrum Visualizer */}
        <HudCard
          title="ACOUSTIC SPECTRUM & WAVEFORM"
          subtitle="REAL-TIME WEB AUDIO API ANALYZER"
          badge={`${voiceState}`}
          className="lg:col-span-2"
        >
          <VoiceWaveformVisualizer state={voiceState} height={105} />

          {/* Live Streaming Transcript */}
          <div className="mt-3 p-3 rounded bg-[#011422]/80 border border-cyan-500/30 min-h-[46px] flex flex-col justify-center">
            <div className="text-[10px] text-cyan-500/70 mb-0.5">LIVE TRANSCRIPTION BUFFER:</div>
            <div className="text-cyan-200 text-xs font-mono">
              {interimText ? (
                <span className="text-cyan-400 italic">"{interimText}..."</span>
              ) : currentText ? (
                <span className="text-white font-bold">"{currentText}"</span>
              ) : (
                <span className="text-cyan-600/70">
                  {isListening
                    ? "Streaming audio... start speaking."
                    : "No active speech buffer. Activate microphone above."}
                </span>
              )}
            </div>
          </div>
        </HudCard>
      </div>

      {/* Grid 2: Speech Output & Audio Configuration */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Text-To-Speech Synthesis Controller */}
        <HudCard
          title="TEXT-TO-SPEECH SYNTHESIS ENGINE"
          subtitle="DUAL PIPELINE // BROWSER SPEECH + WINDOWS SAPI"
          badge={isSpeaking ? 'TRANSMITTING' : 'IDLE'}
          badgeVariant={isSpeaking ? 'cyan' : 'gray'}
        >
          <div className="space-y-3 text-xs">
            <div>
              <label className="text-[10px] text-cyan-500/80 block mb-1">
                SYNTHESIS PAYLOAD (DISPATCH DIRECTIVE):
              </label>
              <textarea
                value={testText}
                onChange={(e) => setTestText(e.target.value)}
                rows={2}
                className="w-full bg-[#011422] border border-cyan-500/40 focus:border-cyan-300 rounded p-2 text-xs text-cyan-200 font-mono outline-none resize-none"
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => handleSpeakTest()}
                disabled={isSpeaking}
                className="flex-1 py-2 text-xs hud-orbitron font-bold uppercase tracking-wider text-cyan-300 bg-cyan-950/70 hover:bg-cyan-800 border border-cyan-400/40 rounded transition-all cursor-pointer shadow-[0_0_12px_rgba(0,243,255,0.25)]"
              >
                {isSpeaking ? 'TRANSMITTING...' : 'VOCALIZE TEXT'}
              </button>
              {isSpeaking && (
                <button
                  onClick={() => voiceManager.stopSpeaking()}
                  className="px-4 py-2 text-xs hud-orbitron font-bold uppercase tracking-wider text-red-300 bg-red-950/60 hover:bg-red-900 border border-red-500/50 rounded cursor-pointer"
                >
                  HALT
                </button>
              )}
            </div>

            {/* Quick vocal presets */}
            <div className="pt-2 border-t border-cyan-500/20">
              <div className="text-[10px] text-cyan-500/70 mb-1.5">TEST DIRECTIVES:</div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'JARVIS MK-VII voice bus operational.',
                  'Diagnostics nominal. 3D Holographic HUD operating at 60 FPS.',
                  'Rerouting Arc Reactor flux to secondary rings.',
                ].map((txt, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSpeakTest(txt)}
                    className="text-[10px] px-2 py-0.5 rounded bg-cyan-950/30 hover:bg-cyan-900/50 border border-cyan-500/30 text-cyan-400 hover:text-cyan-200 cursor-pointer"
                  >
                    "{txt.slice(0, 32)}..."
                  </button>
                ))}
              </div>
            </div>
          </div>
        </HudCard>

        {/* Audio Input / Output Controls & Settings */}
        <HudCard
          title="AUDIO SETTINGS & SPEECH PREFERENCES"
          subtitle="PITCH, VELOCITY & VOICE ENUMERATION"
          badge="PARAMETERS"
        >
          <div className="space-y-3 text-xs">
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-cyan-500/80">SYNTHESIS VOICE (SYSTEM ENUMERATION):</span>
                <span className="text-cyan-300 font-bold">{config.preferredVoice}</span>
              </div>
              <select
                value={config.preferredVoice}
                onChange={(e) => handleConfigChange('preferredVoice', e.target.value)}
                className="w-full bg-[#011422] border border-cyan-500/40 text-cyan-200 rounded px-2.5 py-1.5 outline-none font-mono text-xs"
              >
                <option value="British (Daniel/UK)">British Tech (Daniel / UK)</option>
                <option value="British (Oliver/UK)">British Formal (Oliver / UK)</option>
                {voices.map((v, i) => (
                  <option key={i} value={v.name}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-cyan-500/80">SPEECH VELOCITY (RATE):</span>
                <span className="text-cyan-300 font-bold">{config.rate}x</span>
              </div>
              <input
                type="range"
                min="0.7"
                max="1.5"
                step="0.05"
                value={config.rate}
                onChange={(e) => handleConfigChange('rate', parseFloat(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-cyan-500/80">ACOUSTIC PITCH:</span>
                <span className="text-cyan-300 font-bold">{config.pitch}x</span>
              </div>
              <input
                type="range"
                min="0.7"
                max="1.3"
                step="0.05"
                value={config.pitch}
                onChange={(e) => handleConfigChange('pitch', parseFloat(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-cyan-500/80">OUTPUT VOLUME:</span>
                <span className="text-cyan-300 font-bold">{Math.round(config.volume * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.0"
                max="1.0"
                step="0.05"
                value={config.volume}
                onChange={(e) => handleConfigChange('volume', parseFloat(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>
          </div>
        </HudCard>
      </div>

      {/* Speech-to-Text Transcription History Log */}
      <HudCard
        title="SPEECH-TO-TEXT TRANSCRIPTION AUDIT LOG"
        subtitle="VERIFIED ACOUSTIC RECORDINGS & CONFIDENCE"
        badge={`${history.length} TRANSCRIPTS`}
      >
        {history.length === 0 ? (
          <div className="p-6 text-center text-cyan-600/80">
            No voice transcriptions logged yet. Activate the microphone or speak a directive.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-cyan-500/30 text-[10px] text-cyan-500/70 uppercase">
                  <th className="py-2 px-3">TIMESTAMP</th>
                  <th className="py-2 px-3">TRANSCRIPTION</th>
                  <th className="py-2 px-3">CONFIDENCE</th>
                  <th className="py-2 px-3">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cyan-500/15">
                {history.map((item) => (
                  <tr key={item.id} className="hover:bg-cyan-950/20">
                    <td className="py-2 px-3 text-cyan-500/80 font-mono text-[11px]">
                      {new Date(item.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-2 px-3 font-bold text-cyan-200">
                      "{item.text}"
                    </td>
                    <td className="py-2 px-3">
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-cyan-950/60 border border-cyan-400/40 text-cyan-300">
                        {item.confidence}%
                      </span>
                    </td>
                    <td className="py-2 px-3">
                      <button
                        onClick={() => handleSpeakTest(item.text)}
                        className="text-[10px] px-2 py-0.5 rounded bg-cyan-950/40 hover:bg-cyan-900 border border-cyan-500/30 text-cyan-300 cursor-pointer"
                      >
                        RE-PLAY 🔈
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </HudCard>

      {/* Future Brain Adapter Integration Notice */}
      <HudCard
        title="FUTURE BRAIN ADAPTER INTEGRATION & PLACEHOLDER PROTOCOL"
        subtitle="CLEARLY LABELLED SCAFFOLD BOUNDARY RESPONSES"
        badge="TRANSPARENT ARCHITECTURE"
      >
        <p className="text-xs text-cyan-400/80 leading-relaxed">
          Recognized vocal directives pass directly to the future brain adapter boundary via <code>/api/brain/directive</code>. In strict compliance with the architecture rules, no AI brain or simulated intelligence is created. The voice system speaks clearly labelled placeholder test responses only:
          <code className="block mt-1 text-cyan-300">
            [PLACEHOLDER TEST RESPONSE] Received: '&lt;directive&gt;'. Brain integration boundary status: READY. No AI brain loaded.
          </code>
        </p>
      </HudCard>
    </div>
  );
}
