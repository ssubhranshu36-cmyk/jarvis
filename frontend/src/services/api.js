const API_BASE = '/api';

async function handleResponse(res) {
  if (!res.ok) {
    let errMessage = `HTTP error ${res.status}`;
    try {
      const errJson = await res.json();
      errMessage = errJson.error?.message || errJson.detail || errMessage;
    } catch (_) {}
    throw new Error(errMessage);
  }
  return res.json();
}

export const api = {
  // Health & Diagnostics
  getHealth: () => fetch(`${API_BASE}/health`).then(handleResponse),
  getDiagnostics: () => fetch(`${API_BASE}/diagnostics`).then(handleResponse),

  // System Monitor
  getSystemStatus: () => fetch(`${API_BASE}/system/status`).then(handleResponse),
  getProcesses: (limit = 25) => fetch(`${API_BASE}/system/processes?limit=${limit}`).then(handleResponse),
  getNetwork: () => fetch(`${API_BASE}/system/network`).then(handleResponse),
  getDisks: () => fetch(`${API_BASE}/system/disks`).then(handleResponse),
  getLogs: () => fetch(`${API_BASE}/system/logs`).then(handleResponse),

  // Command Execution
  executeCommand: (command, args = null) =>
    fetch(`${API_BASE}/commands/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command, args }),
    }).then(handleResponse),

  getCommandHistory: (limit = 30) =>
    fetch(`${API_BASE}/commands/history?limit=${limit}`).then(handleResponse),

  // Phase 8: Local Execution Framework
  executeAction: ({ action, params, directive, confirmed = false }) =>
    fetch(`${API_BASE}/execution/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, params, directive, confirmed }),
    }).then(handleResponse),

  confirmAction: (token, approved = true) =>
    fetch(`${API_BASE}/execution/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, approved }),
    }).then(handleResponse),

  getExecutionAudit: (limit = 50, action = null) => {
    const query = action ? `?limit=${limit}&action=${encodeURIComponent(action)}` : `?limit=${limit}`;
    return fetch(`${API_BASE}/execution/audit${query}`).then(handleResponse);
  },

  getExecutionManifest: () =>
    fetch(`${API_BASE}/execution/manifest`).then(handleResponse),

  // Voice Services
  speak: (text, rate = 175, volume = 100) =>
    fetch(`${API_BASE}/voice/speak`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, rate, volume }),
    }).then(handleResponse),

  getVoiceStatus: () => fetch(`${API_BASE}/voice/status`).then(handleResponse),

  // Local Storage
  listStorage: () => fetch(`${API_BASE}/storage`).then(handleResponse),
  getStorageKey: (key) => fetch(`${API_BASE}/storage/${encodeURIComponent(key)}`).then(handleResponse),
  setStorageKey: (key, value) =>
    fetch(`${API_BASE}/storage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, value }),
    }).then(handleResponse),
  deleteStorageKey: (key) =>
    fetch(`${API_BASE}/storage/${encodeURIComponent(key)}`, {
      method: 'DELETE',
    }).then(handleResponse),

  // Future Brain Adapter Boundary (Empty Integration Boundary)
  getBrainInfo: () => fetch(`${API_BASE}/brain/info`).then(handleResponse),
  sendBrainDirective: (directive, context = null) =>
    fetch(`${API_BASE}/brain/directive`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ directive, context }),
    }).then(handleResponse),
};
