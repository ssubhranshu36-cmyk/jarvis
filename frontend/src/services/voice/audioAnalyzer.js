/**
 * Web Audio API Audio Analyzer & Live Microphone VAD Visualizer
 */

class AudioAnalyzerService {
  constructor() {
    this.audioContext = null;
    this.analyser = null;
    this.mediaStream = null;
    this.sourceNode = null;
    this.frequencyData = null;
    this.timeDomainData = null;
    this.isActive = false;
    this.fftSize = 128;
    this.listeners = new Set();
  }

  async startListening() {
    if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.isActive = true;
      return false;
    }

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.audioContext = new AudioCtx();
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }

      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = this.fftSize;
      this.analyser.smoothingTimeConstant = 0.8;

      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      this.sourceNode = this.audioContext.createMediaStreamSource(this.mediaStream);
      this.sourceNode.connect(this.analyser);

      const bufferLength = this.analyser.frequencyBinCount;
      this.frequencyData = new Uint8Array(bufferLength);
      this.timeDomainData = new Uint8Array(bufferLength);
      this.isActive = true;

      this.notifyListeners({ type: 'AUDIO_READY' });
      return true;
    } catch (err) {
      console.warn('Microphone stream access notice:', err.message);
      this.isActive = true; // Fallback to procedural generator mode
      this.notifyListeners({ type: 'AUDIO_FALLBACK', error: err });
      return false;
    }
  }

  stopListening() {
    this.isActive = false;
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    if (this.audioContext && this.audioContext.state !== 'closed') {
      try {
        this.audioContext.close();
      } catch {}
      this.audioContext = null;
    }
    this.notifyListeners({ type: 'AUDIO_STOPPED' });
  }

  getFrequencyData() {
    if (this.analyser && this.frequencyData) {
      this.analyser.getByteFrequencyData(this.frequencyData);
      return this.frequencyData;
    }

    // Procedural fallback spectrum for visual realism when hardware mic is absent
    const count = this.fftSize / 2;
    const fakeData = new Uint8Array(count);
    const now = Date.now() * 0.005;
    for (let i = 0; i < count; i++) {
      const val = Math.sin(now + i * 0.3) * 0.5 + 0.5;
      fakeData[i] = Math.round(val * 140);
    }
    return fakeData;
  }

  getVolume() {
    const data = this.getFrequencyData();
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      sum += data[i];
    }
    const avg = sum / data.length;
    return Math.min(100, Math.round((avg / 255) * 100));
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
        console.warn('Audio analyzer listener error', e);
      }
    });
  }
}

export const audioAnalyzerService = new AudioAnalyzerService();
