/**
 * Central JARVIS Voice Interaction Manager
 * Connects speech recognition, speech synthesis, audio analyzer, and HUD states
 */
import {
  VOICE_STATE,
  PERMISSION_STATE,
  DEFAULT_VOICE_CONFIG,
} from './voiceTypes';
import { speechRecognitionService } from './speechRecognition';
import { speechSynthesisService } from './speechSynthesis';
import { audioAnalyzerService } from './audioAnalyzer';
import { api } from '../api';

class VoiceManager {
  constructor() {
    this.state = VOICE_STATE.IDLE;
    this.config = { ...DEFAULT_VOICE_CONFIG };
    this.permissionState = PERMISSION_STATE.PROMPT;
    this.currentTranscript = '';
    this.interimTranscript = '';
    this.transcriptionHistory = [];
    this.listeners = new Set();
    this.lastError = null;

    // Load saved settings if in browser
    if (typeof localStorage !== 'undefined') {
      try {
        const saved = localStorage.getItem('jarvis_voice_config');
        if (saved) this.config = { ...this.config, ...JSON.parse(saved) };
      } catch {}
    }

    this.initListeners();
    this.checkInitialPermissions();
  }

  async checkInitialPermissions() {
    this.permissionState = await speechRecognitionService.checkPermission();
    this.notifyListeners({ type: 'PERMISSION_CHANGED', state: this.permissionState });
  }

  initListeners() {
    // Speech Recognition events
    speechRecognitionService.subscribe((event) => {
      switch (event.type) {
        case 'START':
          this.setState(VOICE_STATE.LISTENING);
          audioAnalyzerService.startListening();
          break;

        case 'RESULT':
          if (event.data.isFinal) {
            this.currentTranscript = event.data.final;
            this.interimTranscript = '';
            this.addHistoryRecord(event.data.final, event.data.confidence);
            this.handleFinalDirective(event.data.final);
          } else {
            this.interimTranscript = event.data.interim;
            this.notifyListeners({
              type: 'INTERIM_TRANSCRIPT',
              transcript: event.data.interim,
            });
          }
          break;

        case 'ERROR':
          this.lastError = event.error;
          this.setState(VOICE_STATE.ERROR);
          audioAnalyzerService.stopListening();
          setTimeout(() => this.setState(VOICE_STATE.IDLE), 3000);
          break;

        case 'END':
          audioAnalyzerService.stopListening();
          if (this.state === VOICE_STATE.LISTENING) {
            this.setState(VOICE_STATE.IDLE);
          }
          break;

        default:
          break;
      }
    });

    // Speech Synthesis events
    speechSynthesisService.subscribe((event) => {
      switch (event.type) {
        case 'SPEAKING':
          this.setState(VOICE_STATE.SPEAKING);
          break;

        case 'END':
          if (this.state === VOICE_STATE.SPEAKING) {
            this.setState(VOICE_STATE.IDLE);
          }
          break;

        case 'ERROR':
          this.setState(VOICE_STATE.ERROR);
          setTimeout(() => this.setState(VOICE_STATE.IDLE), 2500);
          break;

        default:
          break;
      }
    });
  }

  setState(newState) {
    if (this.state !== newState) {
      this.state = newState;
      this.notifyListeners({ type: 'STATE_CHANGED', state: newState });
    }
  }

  addHistoryRecord(transcript, confidence = 0.95) {
    const record = {
      id: 'tx-' + Date.now(),
      text: transcript,
      confidence: Math.round(confidence * 100),
      timestamp: new Date().toISOString(),
      duration: '1.2s',
    };
    this.transcriptionHistory.unshift(record);
    if (this.transcriptionHistory.length > 25) {
      this.transcriptionHistory.pop();
    }
    this.notifyListeners({ type: 'HISTORY_UPDATED', history: this.transcriptionHistory });
  }

  // Handle recognized vocal directive
  async handleFinalDirective(text) {
    if (!text || !text.trim()) return;
    const cleanText = text.trim();

    this.setState(VOICE_STATE.PROCESSING);
    this.notifyListeners({ type: 'DIRECTIVE_PROCESSING', text: cleanText });

    const lower = cleanText.toLowerCase();

    // Check if directive matches Phase 8 execution framework allowlist (e.g. "open notepad", "run ipconfig")
    try {
      const execRes = await api.executeAction({ directive: cleanText });
      if (execRes.success) {
        this.setState(VOICE_STATE.EXECUTING);
        this.speak(execRes.message || `Directive executed, sir.`);
        setTimeout(() => this.setState(VOICE_STATE.IDLE), 2500);
        return;
      }
    } catch (_) {
      // If not an allowlisted execution directive, fall through to boundary
    }

    // Check for real Windows commands dispatch fallback
    if (lower.includes('calc') || lower.includes('calculator')) {
      this.setState(VOICE_STATE.RESPONDING);
      api.executeCommand('calculator', 'system_app')
        .then(() => {
          this.speak(`Windows Calculator initiated, sir.`);
        })
        .catch((err) => {
          this.speak(`Error launching calculator: ${err.message}`);
        });
      return;
    }

    if (lower.includes('notepad')) {
      this.setState(VOICE_STATE.RESPONDING);
      api.executeCommand('notepad', 'system_app')
        .then(() => {
          this.speak(`Notepad process dispatched successfully.`);
        })
        .catch((err) => {
          this.speak(`Error launching notepad: ${err.message}`);
        });
      return;
    }

    // Pass vocal text to future brain integration adapter boundary
    try {
      this.setState(VOICE_STATE.RESPONDING);
      const boundaryRes = await api.sendBrainDirective(cleanText);

      // Rule: Do not invent AI brain or pretend intelligence. Use clearly labelled placeholder responses.
      const placeholderResponse = `[PLACEHOLDER TEST RESPONSE] Received: '${cleanText}'. Brain integration boundary status: ${boundaryRes.status || 'READY'}. No AI brain loaded.`;

      this.speak(placeholderResponse);
    } catch (err) {
      // Offline fallback test response
      const fallbackPlaceholder = `[PLACEHOLDER TEST RESPONSE] Processed: '${cleanText}'. Boundary operational.`;
      this.speak(fallbackPlaceholder);
    }
  }

  // Start microphone listening
  startMicrophone() {
    this.lastError = null;
    this.currentTranscript = '';
    this.interimTranscript = '';
    speechRecognitionService.start(this.config);
  }

  // Stop microphone listening
  stopMicrophone() {
    speechRecognitionService.stop();
    audioAnalyzerService.stopListening();
    this.setState(VOICE_STATE.IDLE);
  }

  // Toggle microphone
  toggleMicrophone() {
    if (this.state === VOICE_STATE.LISTENING) {
      this.stopMicrophone();
    } else {
      this.startMicrophone();
    }
  }

  // Synthesize and speak text
  speak(text, customOptions = {}) {
    const opts = { ...this.config, ...customOptions };
    speechSynthesisService.speak(text, opts);
  }

  // Stop speaking
  stopSpeaking() {
    speechSynthesisService.stop();
    this.setState(VOICE_STATE.IDLE);
  }

  // Update voice configuration & persist
  updateConfig(newConfig) {
    this.config = { ...this.config, ...newConfig };
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('jarvis_voice_config', JSON.stringify(this.config));
      } catch {}
    }
    this.notifyListeners({ type: 'CONFIG_UPDATED', config: this.config });
  }

  getVoices() {
    return speechSynthesisService.getVoices();
  }

  getFrequencyData() {
    return audioAnalyzerService.getFrequencyData();
  }

  getMicVolume() {
    return audioAnalyzerService.getVolume();
  }

  subscribe(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  notifyListeners(event) {
    this.listeners.forEach((cb) => {
      try {
        cb(event);
      } catch (e) {
        console.warn('VoiceManager listener error', e);
      }
    });
  }
}

export const voiceManager = new VoiceManager();
