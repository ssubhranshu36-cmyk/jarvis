import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { voiceManager } from '../../services/voice/voiceManager';
import { VOICE_STATE } from '../../services/voice/voiceTypes';

export default function JarvisVoiceCommandBar({
  state = 'IDLE',
  onStateChange,
  transcript = '',
  onTranscriptChange,
  onCommandDispatched,
}) {
  const [inputText, setInputText] = useState('');

  useEffect(() => {
    const unsubscribe = voiceManager.subscribe((event) => {
      switch (event.type) {
        case 'STATE_CHANGED':
          onStateChange?.(event.state);
          break;
        case 'INTERIM_TRANSCRIPT':
          onTranscriptChange?.(`"${event.transcript}..."`);
          break;
        case 'DIRECTIVE_PROCESSING':
          onTranscriptChange?.(`PROCESSING: "${event.text}"`);
          break;
        default:
          break;
      }
    });

    return () => unsubscribe();
  }, [onStateChange, onTranscriptChange]);

  const isListening = state === VOICE_STATE.LISTENING || state === 'LISTENING';

  const handleMicToggle = () => {
    voiceManager.toggleMicrophone();
  };

  const handleTransmit = () => {
    if (!inputText || !inputText.trim()) return;
    const clean = inputText.trim();
    voiceManager.handleFinalDirective(clean);
    onCommandDispatched?.(clean);
    setInputText('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      handleTransmit();
    }
  };

  return (
    <div className="w-full max-w-4xl px-4 z-30 select-none">
      {/* Response Status / Transcript Banner */}
      <AnimatePresence>
        {transcript && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            className="mb-1.5 text-center"
          >
            <span className="inline-block px-3 py-0.5 border border-cyan-400/30 bg-cyan-950/30 backdrop-blur-sm text-[10px] font-mono text-cyan-200 tracking-wider shadow-[0_0_12px_rgba(0,240,255,0.15)]">
              {transcript}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Transparent Holographic Command Bar */}
      <div className="relative bg-gradient-to-r from-transparent via-cyan-950/25 to-transparent border-t border-b border-cyan-400/30 px-3 py-1.5 flex items-center gap-2.5 backdrop-blur-[2px]">
        {/* HUD Technical Corner Accents */}
        <div className="absolute top-0 left-0 w-2 h-2 border-t border-l border-cyan-400/80" />
        <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-cyan-400/80" />
        <div className="absolute bottom-0 left-0 w-2 h-2 border-b border-l border-cyan-400/80" />
        <div className="absolute bottom-0 right-0 w-2 h-2 border-b border-r border-cyan-400/80" />

        {/* Circular Glowing Arc Reactor Microphone Button */}
        <button
          onClick={handleMicToggle}
          title={isListening ? 'Mute Microphone' : 'Activate Microphone'}
          className={`relative w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 transition-all cursor-pointer ${
            isListening
              ? 'bg-cyan-500/30 text-white border border-cyan-300 shadow-[0_0_18px_#00f0ff]'
              : 'bg-cyan-950/50 text-cyan-300 border border-cyan-400/40 hover:bg-cyan-900/50 hover:border-cyan-300 shadow-[0_0_8px_rgba(0,240,255,0.2)]'
          }`}
        >
          {/* Animated Pulsing Ring when listening */}
          {isListening && (
            <span className="absolute inset-0 rounded-full border border-cyan-400 animate-ping opacity-75" />
          )}

          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
            <line x1="12" y1="19" x2="12" y2="22" />
          </svg>
        </button>

        {/* Real-time Listening Indicator Audio Waveform Bars */}
        {isListening ? (
          <div className="flex items-center gap-0.5 px-1.5 h-5">
            <span className="w-0.5 bg-cyan-400 h-2 animate-pulse" />
            <span className="w-0.5 bg-cyan-300 h-4 animate-pulse [animation-delay:100ms]" />
            <span className="w-0.5 bg-cyan-200 h-5 animate-pulse [animation-delay:200ms]" />
            <span className="w-0.5 bg-cyan-300 h-3 animate-pulse [animation-delay:300ms]" />
            <span className="w-0.5 bg-cyan-400 h-4 animate-pulse [animation-delay:150ms]" />
            <span className="w-0.5 bg-cyan-200 h-2 animate-pulse [animation-delay:250ms]" />
          </div>
        ) : (
          <div className="flex items-center gap-1 text-[9px] font-mono text-cyan-400/50 uppercase tracking-widest pl-1">
            <span>JARVIS</span>
            <span className="text-cyan-400/70 font-bold">//:</span>
          </div>
        )}

        {/* Monospace Command Input Field */}
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Speak or enter directive..."
          className="flex-1 bg-transparent px-2 py-1 text-xs font-mono text-cyan-100 placeholder-cyan-500/40 focus:outline-none tracking-wider"
        />

        {/* Holographic TRANSMIT Button */}
        <button
          onClick={handleTransmit}
          disabled={!inputText.trim()}
          className={`px-3 py-1 text-[10px] font-mono tracking-widest uppercase transition-all flex items-center gap-1.5 border ${
            inputText.trim()
              ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 hover:bg-cyan-400 hover:text-black shadow-[0_0_10px_rgba(0,240,255,0.4)] cursor-pointer'
              : 'border-cyan-500/20 text-cyan-500/30 cursor-not-allowed bg-transparent'
          }`}
        >
          <span>Transmit</span>
          <svg viewBox="0 0 24 24" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="22" y1="2" x2="11" y2="13" />
            <polygon points="22 2 15 22 11 13 2 9 22 2" />
          </svg>
        </button>
      </div>
    </div>
  );
}
