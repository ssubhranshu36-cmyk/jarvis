import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../services/api';

export default function StitchCommandPanel({
  state = 'IDLE',
  onStateChange,
  transcript,
  onTranscriptChange,
}) {
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);

  // Initialize Web Speech Recognition if available
  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
        onStateChange?.('LISTENING');
        onTranscriptChange?.('Listening... speak directive now.');
      };

      recognition.onresult = (event) => {
        let text = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          text += event.results[i][0].transcript;
        }
        onTranscriptChange?.(`"${text}"`);
        if (event.results[0].isFinal) {
          handleExecute(text);
        }
      };

      recognition.onerror = (e) => {
        setIsListening(false);
        onStateChange?.('ERROR');
        onTranscriptChange?.(`Speech detection error: ${e.error || 'Check microphone permission.'}`);
        setTimeout(() => onStateChange?.('IDLE'), 3500);
      };

      recognition.onend = () => {
        setIsListening(false);
        if (state === 'LISTENING') {
          onStateChange?.('IDLE');
        }
      };

      recognitionRef.current = recognition;
    }
  }, [state, onStateChange, onTranscriptChange]);

  // Synthetic JARVIS Voice Synthesizer
  const speakJARVIS = (text, onComplete) => {
    onStateChange?.('SPEAKING');
    onTranscriptChange?.(`"${text}"`);

    // In parallel, queue Windows SAPI speech via FastAPI backend
    api.speakVoice(text).catch(() => {});

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.05;
      utterance.pitch = 0.95;

      const voices = window.speechSynthesis.getVoices();
      const britishVoice = voices.find(
        (v) =>
          v.lang.includes('en-GB') ||
          v.name.includes('UK') ||
          v.name.includes('Daniel') ||
          v.name.includes('Oliver')
      );
      if (britishVoice) utterance.voice = britishVoice;

      utterance.onend = () => {
        if (onComplete) onComplete();
        else {
          onStateChange?.('IDLE');
        }
      };

      utterance.onerror = () => {
        setTimeout(() => {
          if (onComplete) onComplete();
          else onStateChange?.('IDLE');
        }, 2000);
      };

      window.speechSynthesis.speak(utterance);
    } else {
      setTimeout(() => {
        if (onComplete) onComplete();
        else onStateChange?.('IDLE');
      }, 2500);
    }
  };

  const handleExecute = (input) => {
    if (!input || !input.trim()) return;
    const cmd = input.trim();
    onStateChange?.('PROCESSING');
    onTranscriptChange?.(`PROCESSING DIRECTIVE: "${cmd}"`);

    const lower = cmd.toLowerCase();

    // Check for error simulation or trigger
    if (lower.includes('error') || lower.includes('fail') || lower.includes('fault')) {
      setTimeout(() => {
        onStateChange?.('ERROR');
        onTranscriptChange?.('CRITICAL ALERT: System protocol failure simulated across sector 4.');
        setTimeout(() => onStateChange?.('IDLE'), 3500);
      }, 1000);
      return;
    }

    // Check for disconnected state check
    if (lower.includes('disconnect') || lower.includes('offline') || lower.includes('brain')) {
      setTimeout(() => {
        onStateChange?.('DISCONNECTED');
        onTranscriptChange?.(
          'BRAIN BOUNDARY STATUS: Empty integration boundary only. No AI brain is operating.'
        );
        setTimeout(() => onStateChange?.('IDLE'), 4000);
      }, 900);
      return;
    }

    // Execute real Windows command if matched
    if (lower.includes('calc') || lower.includes('calculator')) {
      onStateChange?.('EXECUTING');
      api.executeCommand('calculator', 'system_app')
        .then(() => {
          onStateChange?.('RESPONDING');
          speakJARVIS('Windows Calculator initiated, sir.');
        })
        .catch((err) => {
          onStateChange?.('ERROR');
          onTranscriptChange?.(`Execution error: ${err.message}`);
          setTimeout(() => onStateChange?.('IDLE'), 3500);
        });
      return;
    }

    if (lower.includes('notepad')) {
      onStateChange?.('EXECUTING');
      api.executeCommand('notepad', 'system_app')
        .then(() => {
          onStateChange?.('RESPONDING');
          speakJARVIS('Notepad process dispatched successfully.');
        })
        .catch((err) => {
          onStateChange?.('ERROR');
          onTranscriptChange?.(`Execution error: ${err.message}`);
          setTimeout(() => onStateChange?.('IDLE'), 3500);
        });
      return;
    }

    // Directives processing
    setTimeout(() => {
      onStateChange?.('RESPONDING');
      if (lower.includes('diagnostic') || lower.includes('scan')) {
        onStateChange?.('EXECUTING');
        onTranscriptChange?.('EXECUTING SYSTEM DIAGNOSTICS ACROSS 3D HOLOGRAPHIC NODES...');
        setTimeout(() => {
          speakJARVIS(
            'Diagnostics nominal, sir. All WebGL concentric rings and particle systems calibrated to zero point zero one percent.'
          );
        }, 1400);
      } else if (lower.includes('hud') || lower.includes('calibrate')) {
        onStateChange?.('EXECUTING');
        onTranscriptChange?.('RE-CALIBRATING 3D POLARIZATION & WEBGL PROJECTION...');
        setTimeout(() => {
          speakJARVIS(
            'Holographic realignment complete. 3D projection optics operating at 60 FPS.'
          );
        }, 1200);
      } else if (
        lower.includes('power') ||
        lower.includes('protocol') ||
        lower.includes('shields')
      ) {
        onStateChange?.('EXECUTING');
        onTranscriptChange?.('RE-ROUTING ARC REACTOR FLUX...');
        setTimeout(() => {
          speakJARVIS(
            'Power protocols engaged. Auxiliary arcs synchronized with the central 3D core.'
          );
        }, 1400);
      } else if (lower.includes('telemetry') || lower.includes('status')) {
        speakJARVIS(
          'Full telemetry active. Global positioning locked, neural latency is under two milliseconds.'
        );
      } else {
        speakJARVIS(`Understood, sir. Executing command directive for: ${cmd}.`);
      }
    }, 800);
  };

  const handleMicClick = () => {
    if (isListening) {
      if (recognitionRef.current) recognitionRef.current.stop();
      setIsListening(false);
      onStateChange?.('IDLE');
    } else {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.start();
        } catch {
          recognitionRef.current.stop();
          setIsListening(true);
          onStateChange?.('LISTENING');
        }
      } else {
        setIsListening(true);
        onStateChange?.('LISTENING');
        onTranscriptChange?.("Listening (simulated)... 'Run system diagnostics'");
        setTimeout(() => {
          setIsListening(false);
          handleExecute('Run full system diagnostic');
        }, 2400);
      }
    }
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
          className="group relative flex items-center justify-center w-14 h-14 rounded-full bg-gradient-to-b from-[#021c2e] to-[#010e18] border border-cyan-400/60 hover:border-cyan-300 shadow-[0_0_15px_rgba(0,243,255,0.35)] hover:shadow-[0_0_25px_rgba(0,243,255,0.7)] transition-all duration-300 active:scale-95 cursor-pointer"
        >
          {/* Rotating Micro Reticle around button */}
          <div className="absolute inset-0.5 rounded-full border border-dashed border-cyan-400/40 group-hover:rotate-180 transition-transform duration-1000" />
          <div className="absolute -inset-1 rounded-full border border-cyan-500/20 animate-ping pointer-events-none group-hover:border-cyan-400/50" />

          {/* Microphone Icon */}
          <svg
            className="w-6 h-6 text-cyan-300 drop-shadow-[0_0_8px_#00f3ff] transition-transform group-hover:scale-110"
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

      {/* Quick Directive Shortcuts (Voice Simulator & State Triggers) */}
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
        <button
          onClick={() => handleExecute('SIMULATE ERROR')}
          className="px-2 py-0.5 text-[9px] tracking-widest text-red-400/80 hover:text-red-200 bg-red-950/30 hover:bg-red-900/50 border border-red-500/30 rounded transition-all cursor-pointer font-mono"
        >
          "TEST ERROR"
        </button>
        <button
          onClick={() => handleExecute('CHECK BRAIN BOUNDARY')}
          className="px-2 py-0.5 text-[9px] tracking-widest text-amber-400/80 hover:text-amber-200 bg-amber-950/30 hover:bg-amber-900/50 border border-amber-500/30 rounded transition-all cursor-pointer font-mono"
        >
          "CHECK BRAIN"
        </button>
      </div>
    </motion.div>
  );
}
