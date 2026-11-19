class WebSocketService {
  constructor() {
    this.telemetrySocket = null;
    this.eventsSocket = null;
    this.telemetryListeners = new Set();
    this.eventListeners = new Set();
    this.reconnectTimer = null;
    this.isConnected = false;
  }

  connect() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;

    // 1. Telemetry Socket
    const telemUrl = `${protocol}//${host}/ws/telemetry`;
    try {
      this.telemetrySocket = new WebSocket(telemUrl);
      this.telemetrySocket.onopen = () => {
        this.isConnected = true;
        console.log('[WS] Connected to /ws/telemetry');
      };
      this.telemetrySocket.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          this.telemetryListeners.forEach((listener) => listener(payload));
        } catch (e) {
          console.error('[WS] Parse error in telemetry message', e);
        }
      };
      this.telemetrySocket.onclose = () => {
        this.isConnected = false;
        this.scheduleReconnect();
      };
      this.telemetrySocket.onerror = (err) => {
        console.warn('[WS] Telemetry error', err);
      };
    } catch (err) {
      this.scheduleReconnect();
    }

    // 2. Events Socket
    const eventsUrl = `${protocol}//${host}/ws/events`;
    try {
      this.eventsSocket = new WebSocket(eventsUrl);
      this.eventsSocket.onopen = () => {
        console.log('[WS] Connected to /ws/events');
      };
      this.eventsSocket.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          this.eventListeners.forEach((listener) => listener(payload));
        } catch (e) {
          console.error('[WS] Parse error in events message', e);
        }
      };
      this.eventsSocket.onclose = () => {};
    } catch (_) {}
  }

  scheduleReconnect() {
    if (!this.reconnectTimer) {
      this.reconnectTimer = setTimeout(() => {
        this.reconnectTimer = null;
        this.connect();
      }, 3000);
    }
  }

  subscribeTelemetry(callback) {
    this.telemetryListeners.add(callback);
    return () => this.telemetryListeners.delete(callback);
  }

  subscribeEvents(callback) {
    this.eventListeners.add(callback);
    return () => this.eventListeners.delete(callback);
  }

  sendEvent(action, payload = {}) {
    if (this.eventsSocket && this.eventsSocket.readyState === WebSocket.OPEN) {
      this.eventsSocket.send(JSON.stringify({ action, payload }));
    }
  }

  disconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.telemetrySocket) this.telemetrySocket.close();
    if (this.eventsSocket) this.eventsSocket.close();
  }
}

export const wsService = new WebSocketService();
