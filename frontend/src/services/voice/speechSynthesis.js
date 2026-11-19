/**
 * Modular Speech Synthesis Service & Providers
 */
import { SYNTHESIS_PROVIDERS, DEFAULT_VOICE_CONFIG } from './voiceTypes';
import { api } from '../api';

class WebSpeechSynthesisProvider {
  constructor() {
    this.isAvailable = typeof window !== 'undefined' && 'speechSynthesis' in window;
    this.voices = [];
    if (this.isAvailable) {
      this.loadVoices();
      if (window.speechSynthesis.onvoiceschanged !== undefined) {
        window.speechSynthesis.onvoiceschanged = () => this.loadVoices();
      }
    }
  }

  loadVoices() {
    if (!this.isAvailable) return [];
    this.voices = window.speechSynthesis.getVoices();
    return this.voices;
  }

  getVoices() {
    if (!this.voices || this.voices.length === 0) {
      this.loadVoices();
    }
    return this.voices;
  }

  speak(text, options = {}, callbacks = {}) {
    if (!this.isAvailable) {
      callbacks.onError?.(new Error('WebSpeech Synthesis unsupported'));
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = options.rate ?? DEFAULT_VOICE_CONFIG.rate;
    utterance.pitch = options.pitch ?? DEFAULT_VOICE_CONFIG.pitch;
    utterance.volume = options.volume ?? DEFAULT_VOICE_CONFIG.volume;

    // Resolve voice
    const voices = this.getVoices();
    let selectedVoice = null;

    if (options.preferredVoice) {
      selectedVoice = voices.find((v) =>
        v.name.toLowerCase().includes(options.preferredVoice.toLowerCase())
      );
    }

    if (!selectedVoice) {
      // Default to Daniel, UK, or British accent
      selectedVoice = voices.find(
        (v) =>
          v.lang.includes('en-GB') ||
          v.name.includes('UK') ||
          v.name.includes('Daniel') ||
          v.name.includes('Oliver')
      );
    }

    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }

    utterance.onstart = () => callbacks.onStart?.();
    utterance.onend = () => callbacks.onEnd?.();
    utterance.onerror = (e) => callbacks.onError?.(e);
    utterance.onpause = () => callbacks.onPause?.();
    utterance.onresume = () => callbacks.onResume?.();

    window.speechSynthesis.speak(utterance);
  }

  stop() {
    if (this.isAvailable) {
      window.speechSynthesis.cancel();
    }
  }

  pause() {
    if (this.isAvailable) {
      window.speechSynthesis.pause();
    }
  }

  resume() {
    if (this.isAvailable) {
      window.speechSynthesis.resume();
    }
  }
}

class BackendSapiSpeechProvider {
  constructor() {
    this.isAvailable = true;
  }

  getVoices() {
    return [
      { name: 'Windows SAPI 5.4 Default', lang: 'en-US' },
      { name: 'Microsoft David Desktop', lang: 'en-US' },
      { name: 'Microsoft Zira Desktop', lang: 'en-US' },
    ];
  }

  speak(text, options = {}, callbacks = {}) {
    callbacks.onStart?.();
    const rate = Math.round(((options.rate || 1.0) - 1.0) * 10);
    const volume = Math.round((options.volume || 1.0) * 100);

    api.speakVoice(text, rate, volume)
      .then(() => {
        // Estimate speech duration based on word count
        const wordCount = text.split(/\s+/).length;
        const estimatedMs = Math.max(1200, (wordCount / 2.5) * 1000);
        setTimeout(() => callbacks.onEnd?.(), estimatedMs);
      })
      .catch((err) => callbacks.onError?.(err));
  }

  stop() {
    // SAPI queue cancel if supported
  }

  pause() {}
  resume() {}
}

class CompositeSpeechProvider {
  constructor() {
    this.webProvider = new WebSpeechSynthesisProvider();
    this.sapiProvider = new BackendSapiSpeechProvider();
  }

  getVoices() {
    const webVoices = this.webProvider.getVoices();
    return webVoices.length > 0 ? webVoices : this.sapiProvider.getVoices();
  }

  speak(text, options = {}, callbacks = {}) {
    if (this.webProvider.isAvailable) {
      let ended = false;
      this.webProvider.speak(text, options, {
        onStart: () => callbacks.onStart?.(),
        onEnd: () => {
          ended = true;
          callbacks.onEnd?.();
        },
        onError: () => {
          if (!ended) {
            // Fallback to SAPI
            this.sapiProvider.speak(text, options, callbacks);
          }
        },
      });
    } else {
      this.sapiProvider.speak(text, options, callbacks);
    }
  }

  stop() {
    this.webProvider.stop();
    this.sapiProvider.stop();
  }

  pause() {
    this.webProvider.pause();
  }

  resume() {
    this.webProvider.resume();
  }
}

class SpeechSynthesisService {
  constructor() {
    this.providers = {
      [SYNTHESIS_PROVIDERS.WEB_SPEECH]: new WebSpeechSynthesisProvider(),
      [SYNTHESIS_PROVIDERS.BACKEND_SAPI]: new BackendSapiSpeechProvider(),
      [SYNTHESIS_PROVIDERS.COMPOSITE]: new CompositeSpeechProvider(),
    };
    this.activeProviderName = SYNTHESIS_PROVIDERS.COMPOSITE;
    this.isSpeakingState = false;
    this.listeners = new Set();
  }

  getActiveProvider() {
    return this.providers[this.activeProviderName];
  }

  setProvider(name) {
    if (this.providers[name]) {
      this.activeProviderName = name;
      this.notifyListeners({ type: 'PROVIDER_CHANGED', provider: name });
    }
  }

  getVoices() {
    return this.getActiveProvider().getVoices();
  }

  speak(text, options = {}) {
    this.isSpeakingState = true;
    this.notifyListeners({ type: 'START', text });

    this.getActiveProvider().speak(text, options, {
      onStart: () => {
        this.isSpeakingState = true;
        this.notifyListeners({ type: 'SPEAKING', text });
      },
      onEnd: () => {
        this.isSpeakingState = false;
        this.notifyListeners({ type: 'END', text });
      },
      onError: (err) => {
        this.isSpeakingState = false;
        this.notifyListeners({ type: 'ERROR', error: err });
      },
      onPause: () => this.notifyListeners({ type: 'PAUSE' }),
      onResume: () => this.notifyListeners({ type: 'RESUME' }),
    });
  }

  stop() {
    this.getActiveProvider().stop();
    this.isSpeakingState = false;
    this.notifyListeners({ type: 'STOP' });
  }

  pause() {
    this.getActiveProvider().pause();
    this.notifyListeners({ type: 'PAUSE' });
  }

  resume() {
    this.getActiveProvider().resume();
    this.notifyListeners({ type: 'RESUME' });
  }

  isSpeaking() {
    return this.isSpeakingState;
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
        console.warn('Synthesis listener error', e);
      }
    });
  }
}

export const speechSynthesisService = new SpeechSynthesisService();
