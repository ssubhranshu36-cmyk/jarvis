import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

export default function VoiceInterfaceView({ nightMode, onVoiceStatusChanged }) {
  const [speechText, setSpeechText] = useState('All primary subsystems online and operational, sir.');
  const [rate, setRate] = useState(175);
  const [volume, setVolume] = useState(100);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState(null);
  const [recognitionActive, setRecognitionActive] = useState(false);
  const [transcript, setTranscript] = useState('');

  const primaryColor = nightMode ? 'var(--jarvis-red)' : 'var(--jarvis-cyan)';
  const brightColor = nightMode ? 'var(--jarvis-red-bright)' : 'var(--jarvis-cyan-bright)';

  const loadStatus = async () => {
    try {
      const res = await api.getVoiceStatus();
      setVoiceStatus(res);
      if (onVoiceStatusChanged) onVoiceStatusChanged(res);
    } catch (e) {
      console.warn('Voice status check failed', e);
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleSpeak = async (customText) => {
    const textToSpeak = customText || speechText;
    if (!textToSpeak.trim()) return;

    setIsSynthesizing(true);
    try {
      await api.speak(textToSpeak, rate, volume);
      loadStatus();
    } catch (err) {
      console.error('Speech error', err);
    } finally {
      setTimeout(() => setIsSynthesizing(false), 800);
    }
  };

  const toggleBrowserRecognition = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Web Speech Recognition API is not supported in this browser. Use Chrome/Edge.');
      return;
    }

    if (recognitionActive) {
      setRecognitionActive(false);
      return;
    }

    try {
      const recognizer = new SpeechRecognition();
      recognizer.continuous = false;
      recognizer.interimResults = true;
      recognizer.lang = 'en-US';

      recognizer.onstart = () => {
        setRecognitionActive(true);
        setTranscript('Listening for tactical vocal directive...');
      };

      recognizer.onresult = (event) => {
        const text = Array.from(event.results)
          .map((r) => r[0].transcript)
          .join('');
        setTranscript(text);
      };

      recognizer.onend = () => {
        setRecognitionActive(false);
      };

      recognizer.onerror = () => {
        setRecognitionActive(false);
      };

      recognizer.start();
    } catch (e) {
      console.warn(e);
      setRecognitionActive(false);
    }
  };

  const presets = [
    'JARVIS MK-VII core initialized and standing by.',
    'Diagnostics operational. All power cells and neural pathways functioning within nominal limits.',
    'Engaging low-observability tactical night mode.',
    'System status optimal. Local nodes synchronized.',
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Voice Status & Engine info */}
      <div className="hud-panel" style={{ padding: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '13px', fontWeight: '700', color: brightColor }}>
              NEURAL VOCAL MATRIX & SYNTHESIS
            </div>
            <div style={{ fontSize: '11px', color: 'var(--jarvis-muted)', marginTop: '2px' }}>
              ENGINE: {voiceStatus?.engine || 'Windows SAPI 5.4'} | STATE: {voiceStatus?.state || 'STANDBY'}
            </div>
          </div>
          <button
            onClick={toggleBrowserRecognition}
            className="hud-btn"
            style={{
              background: recognitionActive ? 'rgba(0, 230, 118, 0.25)' : 'rgba(0, 229, 255, 0.12)',
              borderColor: recognitionActive ? 'var(--jarvis-green)' : 'var(--jarvis-cyan-dim)',
              color: recognitionActive ? 'var(--jarvis-green)' : brightColor,
            }}
          >
            {recognitionActive ? '🎙️ VOCAL MATRIX ACTIVE (LISTENING)' : '🎤 TAP TO LISTEN'}
          </button>
        </div>

        {transcript && (
          <div style={{ marginTop: '12px', padding: '10px', background: 'var(--jarvis-card)', borderRadius: '6px', fontSize: '12px', color: brightColor }}>
            <strong>DETECTED:</strong> "{transcript}"
          </div>
        )}
      </div>

      {/* Synthesis Tester */}
      <div className="hud-panel reticle-corner" style={{ padding: '18px' }}>
        <div style={{ fontSize: '11px', color: 'var(--jarvis-muted)', marginBottom: '10px', letterSpacing: '1px' }}>
          TEXT-TO-SPEECH TRANSMITTER
        </div>
        <div style={{ display: 'flex', gap: '10px', marginBottom: '16px' }}>
          <input
            type="text"
            className="hud-input"
            value={speechText}
            onChange={(e) => setSpeechText(e.target.value)}
            placeholder="Type directive for JARVIS to speak aloud..."
          />
          <button
            onClick={() => handleSpeak()}
            disabled={isSynthesizing}
            className="hud-btn hud-btn-primary"
            style={{ minWidth: '100px' }}
          >
            {isSynthesizing ? 'SPEAKING...' : '🔊 SPEAK'}
          </button>
        </div>

        {/* Sliders: Rate & Volume */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', fontSize: '12px' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span style={{ color: 'var(--jarvis-muted)' }}>SPEECH RATE</span>
              <span className="mono" style={{ color: brightColor }}>{rate} WPM</span>
            </div>
            <input
              type="range"
              min="100"
              max="250"
              value={rate}
              onChange={(e) => setRate(Number(e.target.value))}
              style={{ width: '100%', accentColor: primaryColor }}
            />
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span style={{ color: 'var(--jarvis-muted)' }}>SPEECH VOLUME</span>
              <span className="mono" style={{ color: brightColor }}>{volume}%</span>
            </div>
            <input
              type="range"
              min="10"
              max="100"
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              style={{ width: '100%', accentColor: primaryColor }}
            />
          </div>
        </div>
      </div>

      {/* Presets */}
      <div className="hud-panel" style={{ padding: '16px' }}>
        <div style={{ fontSize: '11px', color: 'var(--jarvis-muted)', marginBottom: '10px', letterSpacing: '1px' }}>
          TACTICAL AUDIO TRANSMISSION PRESETS
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {presets.map((p, idx) => (
            <div
              key={idx}
              onClick={() => handleSpeak(p)}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 12px',
                background: 'var(--jarvis-card)',
                borderRadius: '6px',
                border: '1px solid var(--jarvis-border)',
                cursor: 'pointer',
                transition: 'border-color 0.2s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.borderColor = primaryColor)}
              onMouseLeave={(e) => (e.currentTarget.style.borderColor = 'var(--jarvis-border)')}
            >
              <span style={{ fontSize: '12px' }}>"{p}"</span>
              <span style={{ fontSize: '11px', color: brightColor, marginLeft: '12px' }}>PLAY ▶</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
