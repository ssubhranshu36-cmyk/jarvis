/**
 * Modular Speech Recognition Service & Providers
 */
import { PERMISSION_STATE, RECOGNITION_PROVIDERS } from './voiceTypes';

class WebSpeechRecognitionProvider {
  constructor() {
    this.recognition = null;
    this.isAvailable = typeof window !== 'undefined' &&
      !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  init(options = {}) {
    if (!this.isAvailable) return false;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.recognition = new SpeechRecognition();
    this.recognition.continuous = options.continuous ?? false;
    this.recognition.interimResults = true;
    this.recognition.lang = options.language || 'en-US';
    return true;
  }

  start(callbacks) {
    if (!this.recognition && !this.init()) {
      callbacks.onError?.({ error: 'WebSpeech API unsupported in this environment' });
      return;
    }

    this.recognition.onstart = () => callbacks.onStart?.();

    this.recognition.onresult = (event) => {
      let interim = '';
      let finalTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        const item = event.results[i];
        if (item.isFinal) {
          finalTranscript += item[0].transcript;
        } else {
          interim += item[0].transcript;
        }
      }
      callbacks.onResult?.({
        interim: interim.trim(),
        final: finalTranscript.trim(),
        isFinal: !!finalTranscript,
        confidence: event.results[0]?.[0]?.confidence || 0.95,
      });
    };

    this.recognition.onerror = (e) => callbacks.onError?.(e);
    this.recognition.onend = () => callbacks.onEnd?.();

    try {
      this.recognition.start();
    } catch (err) {
      // If already started, restart
      try {
        this.recognition.stop();
        setTimeout(() => this.recognition.start(), 200);
      } catch {
        callbacks.onError?.(err);
      }
    }
  }

  stop() {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {}
    }
  }

  abort() {
    if (this.recognition) {
      try {
        this.recognition.abort();
      } catch {}
    }
  }
}

class MockSpeechRecognitionProvider {
  constructor() {
    this.isAvailable = true;
    this.timer = null;
  }

  init() {
    return true;
  }

  start(callbacks) {
    callbacks.onStart?.();
    const mockPhrases = [
      'run system diagnostics',
      'shields to 100 percent',
      'calibrate 3D holographic HUD',
      'check power cell telemetry',
    ];
    const phrase = mockPhrases[Math.floor(Math.random() * mockPhrases.length)];

    // Stream interim word by word
    const words = phrase.split(' ');
    let current = '';
    let index = 0;

    this.timer = setInterval(() => {
      if (index < words.length) {
        current += (index > 0 ? ' ' : '') + words[index];
        callbacks.onResult?.({
          interim: current,
          final: '',
          isFinal: false,
          confidence: 0.9,
        });
        index++;
      } else {
        clearInterval(this.timer);
        callbacks.onResult?.({
          interim: '',
          final: phrase,
          isFinal: true,
          confidence: 0.98,
        });
        callbacks.onEnd?.();
      }
    }, 400);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
  }

  abort() {
    if (this.timer) clearInterval(this.timer);
  }
}

class SpeechRecognitionService {
  constructor() {
    this.providers = {
      [RECOGNITION_PROVIDERS.WEB_SPEECH]: new WebSpeechRecognitionProvider(),
      [RECOGNITION_PROVIDERS.MOCK_TEST]: new MockSpeechRecognitionProvider(),
    };
    this.activeProviderName = this.providers[RECOGNITION_PROVIDERS.WEB_SPEECH].isAvailable
      ? RECOGNITION_PROVIDERS.WEB_SPEECH
      : RECOGNITION_PROVIDERS.MOCK_TEST;
    this.isListeningState = false;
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

  async checkPermission() {
    if (typeof navigator === 'undefined' || !navigator.permissions) {
      return PERMISSION_STATE.PROMPT;
    }
    try {
      const res = await navigator.permissions.query({ name: 'microphone' });
      return res.state; // 'granted', 'prompt', 'denied'
    } catch {
      return PERMISSION_STATE.PROMPT;
    }
  }

  start(options = {}) {
    const provider = this.getActiveProvider();
    provider.init(options);
    this.isListeningState = true;

    provider.start({
      onStart: () => {
        this.isListeningState = true;
        this.notifyListeners({ type: 'START' });
      },
      onResult: (data) => {
        this.notifyListeners({ type: 'RESULT', data });
      },
      onError: (err) => {
        this.isListeningState = false;
        this.notifyListeners({ type: 'ERROR', error: err });
      },
      onEnd: () => {
        this.isListeningState = false;
        this.notifyListeners({ type: 'END' });
      },
    });
  }

  stop() {
    this.getActiveProvider().stop();
    this.isListeningState = false;
    this.notifyListeners({ type: 'STOP' });
  }

  abort() {
    this.getActiveProvider().abort();
    this.isListeningState = false;
    this.notifyListeners({ type: 'ABORT' });
  }

  isListening() {
    return this.isListeningState;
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
        console.warn('Recognition listener error', e);
      }
    });
  }
}

export const speechRecognitionService = new SpeechRecognitionService();
