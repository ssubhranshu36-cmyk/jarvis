/**
 * JARVIS MK-VII Voice Infrastructure Type Definitions & Constants
 */

export const VOICE_STATE = {
  IDLE: 'IDLE',
  LISTENING: 'LISTENING',
  PROCESSING: 'PROCESSING',
  RESPONDING: 'RESPONDING',
  SPEAKING: 'SPEAKING',
  ERROR: 'ERROR',
};

export const PERMISSION_STATE = {
  GRANTED: 'granted',
  PROMPT: 'prompt',
  DENIED: 'denied',
  UNSUPPORTED: 'unsupported',
};

export const RECOGNITION_PROVIDERS = {
  WEB_SPEECH: 'WEB_SPEECH',
  MOCK_TEST: 'MOCK_TEST',
};

export const SYNTHESIS_PROVIDERS = {
  WEB_SPEECH: 'WEB_SPEECH',
  BACKEND_SAPI: 'BACKEND_SAPI',
  COMPOSITE: 'COMPOSITE',
};

export const DEFAULT_VOICE_CONFIG = {
  language: 'en-US',
  rate: 1.05,
  pitch: 0.95,
  volume: 1.0,
  preferredVoice: 'British (Daniel/UK)',
  continuous: false,
  autoSpeakResponses: true,
};
