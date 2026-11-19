import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { voiceManager } from '../services/voice/voiceManager';
import { VOICE_STATE } from '../services/voice/voiceTypes';

export default function StitchCommandPanel({
  state = 'IDLE',
  onStateChange,
  transcript,
  onTranscriptChange,
}) {
  const [inputText, setInputText] = useState('');

  useEffect(() => {
    // Synchronize with voiceManager state & transcriptions
    const unsubscribe = voiceManager.subscribe((event) => {
      switch (event.type) {
        case 'STATE_CHANGED':
          onStateChange?.(event.state);
          break;
        case 'INTERIM_TRANSCRIPT':
          onTranscriptChange?.(`"${event.transcript}..."`);
          break;
        case 'DIRECTIVE_PROCESSING':
          onTranscriptChange?.(`PROCESSING DIRECTIVE: "${event.text}"`);
          break;
        default:
          break;
      }
    });

    return () => unsubscribe();
  }, [onStateChange, onTranscriptChange]);

  const handleMicClick = () => {
    voiceManager.toggleMicrophone();
  };

  const handleExecute = (input) => {
    if (!input || !input.trim()) return;
    const clean = input.trim();
    voiceManager.handleFinalDirective(clean);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && inputText.trim()) {
      handleExecute(inputText);
      setInputText('');
    }
  };

  const handleTransmit = () => {
    if (inputText.trim()) {
      handleExecute(inputText);
      setInputText('');
    }
  };

  const isListening = state === VOICE_STATE.LISTENING;

  // State-dependent badge appearance matching Stitch
  const getBadgeConfig = () => {
    switch (state) {
      case 'LISTENING':
        return {
          label: 'JARVIS: LISTENING... [AUDIO STREAM]',
          style: 'bg-cyan-900/80 border-cyan-300 text-white shadow-[0_0_15px_#00f3ff]',
          dot: 'bg-cyan-300 animate-ping',
        };
      case 'PROCESSING':
        return {
          label: 'JARVIS: ANALYZING DIRECTIVE...',
          style: 'bg-teal-950/80 border-teal-300 text-teal-200 shadow-[0_0_20px_#00f3ff]',
          dot: 'bg-teal-300 animate-spin',
        };
      case 'RESPONDING':
        return {
          label: 'JARVIS: SYNTHESIZING RESPONSE...',
          style: 'bg-cyan-950/90 border-cyan-300 text-cyan-100 shadow-[0_0_20px_#00f3ff]',
          dot: 'bg-cyan-200 animate-pulse',
        };
      case 'SPEAKING':
        return {
          label: 'JARVIS: TRANSMITTING AUDIO...',
          style: 'bg-cyan-950/90 border-cyan-200 text-white shadow-[0_0_25px_#00f3ff]',
          dot: 'bg-cyan-400 animate-ping',
        };
      case 'EXECUTING':
        return {
          label: 'JARVIS: ENGAGING PROTOCOLS...',
          style: 'bg-blue-950/90 border-cyan-400 text-cyan-200 shadow-[0_0_20px_rgba(0,180,216,0.8)]',
          dot: 'bg-blue-400 animate-bounce',
        };
      case 'ERROR':
        return {
          label: 'JARVIS: SYSTEM FAULT DETECTED',
          style: 'bg-red-950/90 border-red-500 text-red-100 shadow-[0_0_25px_#ff2a2a]',
          dot: 'bg-red-500 animate-ping',
        };
      case 'DISCONNECTED':
        return {
          label: 'JARVIS: DISCONNECTED // BRAIN STANDBY ONLY',
          style: 'bg-amber-950/90 border-amber-500 text-amber-200 shadow-[0_0_15px_#ff9e00]',
          dot: 'bg-amber-500 animate-pulse',
        };
      case 'IDLE':
      default:
        return {
          label: 'JARVIS: READY // AWAITING COMMAND',
          style: 'bg-cyan-950/60 border-cyan-400/40 text-cyan-300',
          dot: 'bg-cyan-400 animate-pulse',
        };
    }
  };

  const badgeConfig = getBadgeConfig();

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{
        opacity: 1,
        y: [0, -2.5, 0],
      }}
      transition={{
        y: { duration: 6, repeat: Infinity, ease: 'easeInOut' },
        opacity: { duration: 0.6 },
      }}
      className="absolute bottom-8 left-1/2 -translate-x-1/2 z-40 w-[90%] max-w-lg flex flex-col items-center select-none"
    >
      {/* State Status & Speech Feedback Terminal */}
      <div className="w-full text-center mb-2 px-4 py-2 bg-gradient-to-r from-transparent via-[#011422]/85 to-transparent border-y border-cyan-500/30 backdrop-blur-sm transition-all duration-300">
        <motion.div
          key={state}
          initial={{ scale: 0.95, opacity: 0.7 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.2 }}
          className={`inline-flex items-center gap-2 px-3 py-0.5 mb-1 rounded-full text-[10px] tracking-[0.25em] hud-orbitron font-semibold uppercase border text-glow transition-all ${badgeConfig.style}`}
        >
          <span className={`w-2 h-2 rounded-full ${badgeConfig.dot}`} />
          <span>{badgeConfig.label}</span>
        </motion.div>

        {/* Live Speech Transcription / JARVIS Response Display */}
        <div className="min-h-[22px] text-xs tracking-wider text-cyan-200 font-mono transition-all duration-200">
          {transcript ||
            `"Say 'JARVIS', click the arc reactor microphone, or select a command below."`}
        </div>
      </div>

      {/* Voice Control Center & Fallback Input */}
      <div className="flex items-center gap-3 w-full justify-center">
        {/* Microphone Activation Button (Arc Reactor Styled Mini Hologram) */}
        <button
          onClick={handleMicClick}
          aria-label="Toggle Microphone Input"
          className={`group relative flex items-center justify-center w-14 h-14 rounded-full border transition-all duration-300 active:scale-95 cursor-pointer ${
            isListening
              ? 'bg-gradient-to-b from-cyan-900 to-cyan-950 border-cyan-300 shadow-[0_0_30px_#00f3ff]'
              : 'bg-gradient-to-b from-[#021c2e] to-[#010e18] border-cyan-400/60 hover:border-cyan-300 shadow-[0_0_15px_rgba(0,243,255,0.35)] hover:shadow-[0_0_25px_rgba(0,243,255,0.7)]'
          }`}
        >
          {/* Rotating Micro Reticle around button */}
          <div
            className={`absolute inset-0.5 rounded-full border border-dashed border-cyan-400/40 ${
              isListening ? 'animate-spin' : 'group-hover:rotate-180'
            } transition-transform duration-1000`}
          />
          <div className="absolute -inset-1 rounded-full border border-cyan-500/20 animate-ping pointer-events-none group-hover:border-cyan-400/50" />

          {/* Microphone Icon */}
          <svg
            className={`w-6 h-6 transition-transform group-hover:scale-110 ${
              isListening
                ? 'text-white drop-shadow-[0_0_10px_#00f3ff]'
                : 'text-cyan-300 drop-shadow-[0_0_8px_#00f3ff]'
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

          {/* Listening Wave effect */}
          {isListening && (
            <div className="absolute -inset-2 rounded-full border border-cyan-400 animate-ping" />
          )}
        </button>

        {/* Transparent Text Fallback Input Bar */}
        <div className="relative flex-1 max-w-xs">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="ENTER DIRECTIVE (e.g. 'run diagnostics', 'shields to 100%')..."
            className="w-full bg-[#011422]/70 border border-cyan-500/40 focus:border-cyan-300 focus:shadow-[0_0_14px_rgba(0,243,255,0.5)] rounded-md px-3 py-2 text-xs text-cyan-200 placeholder-cyan-600/60 font-mono outline-none transition-all tracking-wider"
          />
          <button
            onClick={handleTransmit}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 px-2.5 py-1 text-[10px] uppercase font-bold text-cyan-300 bg-cyan-950/70 hover:bg-cyan-800/80 border border-cyan-400/40 rounded transition-all hover:shadow-[0_0_8px_#00f3ff] cursor-pointer"
          >
            TRANSMIT
          </button>
        </div>
      </div>

      {/* Quick Directive Shortcuts */}
      <div className="flex flex-wrap justify-center gap-2 mt-2.5">
        <button
          onClick={() => handleExecute('DIAGNOSTIC SCAN')}
          className="px-2 py-0.5 text-[9px] tracking-widest text-cyan-400/80 hover:text-cyan-200 bg-cyan-950/30 hover:bg-cyan-900/50 border border-cyan-500/30 rounded transition-all cursor-pointer font-mono"
        >
          "DIAGNOSTIC SCAN"
        </button>
        <button
          onClick={() => handleExecute('CALIBRATE HUD')}
          className="px-2 py-0.5 text-[9px] tracking-widest text-cyan-400/80 hover:text-cyan-200 bg-cyan-950/30 hover:bg-cyan-900/50 border border-cyan-500/30 rounded transition-all cursor-pointer font-mono"
        >
          "CALIBRATE HUD"
        </button>
        <button
          onClick={() => handleExecute('POWER PROTOCOL')}
          className="px-2 py-0.5 text-[9px] tracking-widest text-cyan-400/80 hover:text-cyan-200 bg-cyan-950/30 hover:bg-cyan-900/50 border border-cyan-500/30 rounded transition-all cursor-pointer font-mono"
        >
          "POWER PROTOCOL"
        </button>
        <button
          onClick={() => handleExecute('FULL TELEMETRY')}
          className="px-2 py-0.5 text-[9px] tracking-widest text-cyan-400/80 hover:text-cyan-200 bg-cyan-950/30 hover:bg-cyan-900/50 border border-cyan-500/30 rounded transition-all cursor-pointer font-mono"
        >
          "FULL TELEMETRY"
        </button>
      </div>
    </motion.div>
  );
}
