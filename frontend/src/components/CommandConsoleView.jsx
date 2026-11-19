import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

export default function CommandConsoleView({ nightMode, onCommandExecuted }) {
  const [commandInput, setCommandInput] = useState('');
  const [history, setHistory] = useState([]);
  const [lastOutput, setLastOutput] = useState(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [error, setError] = useState(null);

  const primaryColor = nightMode ? 'var(--jarvis-red)' : 'var(--jarvis-cyan)';
  const brightColor = nightMode ? 'var(--jarvis-red-bright)' : 'var(--jarvis-cyan-bright)';

  const loadHistory = async () => {
    try {
      const res = await api.getCommandHistory(20);
      setHistory(res.history || []);
    } catch (e) {
      console.warn('Failed to fetch history', e);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleExecute = async (cmd) => {
    const target = cmd || commandInput;
    if (!target.trim()) return;

    setIsExecuting(true);
    setError(null);
    try {
      const res = await api.executeCommand(target);
      setLastOutput(res);
      setCommandInput('');
      loadHistory();
      if (onCommandExecuted) onCommandExecuted(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsExecuting(false);
    }
  };

  const quickApps = [
    { label: 'TERMINAL', cmd: 'terminal' },
    { label: 'BROWSER', cmd: 'browser' },
    { label: 'NOTEPAD', cmd: 'notepad' },
    { label: 'CALCULATOR', cmd: 'calculator' },
    { label: 'CAMERA', cmd: 'camera' },
    { label: 'SETTINGS', cmd: 'settings' },
    { label: 'TASK MGR', cmd: 'taskmgr' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Quick Launch Bar */}
      <div className="hud-panel" style={{ padding: '16px' }}>
        <div style={{ fontSize: '11px', color: 'var(--jarvis-muted)', marginBottom: '10px', letterSpacing: '1px' }}>
          LOCAL WINDOWS PROCESS DISPATCHER
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {quickApps.map((app) => (
            <button
              key={app.cmd}
              onClick={() => handleExecute(app.cmd)}
              disabled={isExecuting}
              className="hud-btn"
            >
              🚀 {app.label}
            </button>
          ))}
        </div>
      </div>

      {/* Manual Input Bar */}
      <div className="hud-panel reticle-corner" style={{ padding: '18px' }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleExecute();
          }}
          style={{ display: 'flex', gap: '10px' }}
        >
          <input
            type="text"
            className="hud-input"
            value={commandInput}
            onChange={(e) => setCommandInput(e.target.value)}
            placeholder="Enter application name, shell command, or URL (e.g. 'notepad', 'start https://google.com')..."
            disabled={isExecuting}
          />
          <button type="submit" className="hud-btn hud-btn-primary" disabled={isExecuting}>
            {isExecuting ? 'SPAWNING...' : 'EXECUTE'}
          </button>
        </form>

        {error && (
          <div style={{ marginTop: '12px', padding: '10px', background: 'rgba(255,42,42,0.15)', border: '1px solid var(--jarvis-red)', borderRadius: '6px', fontSize: '12px', color: 'var(--jarvis-red-bright)' }}>
            ⚠️ ERROR: {error}
          </div>
        )}

        {lastOutput && (
          <div style={{ marginTop: '12px', padding: '12px', background: 'var(--jarvis-card)', border: '1px solid var(--jarvis-border)', borderRadius: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: brightColor }}>
              <span>PROCESS SPAWNED: {lastOutput.name}</span>
              <span className="mono">{lastOutput.timestamp?.slice(11, 19)} UTC</span>
            </div>
            <div style={{ fontSize: '12px', color: 'var(--jarvis-text)', marginTop: '4px' }}>
              {lastOutput.message}
            </div>
          </div>
        )}
      </div>

      {/* Command History Table */}
      <div className="hud-panel" style={{ padding: '18px' }}>
        <div style={{ fontSize: '12px', fontWeight: '700', color: brightColor, marginBottom: '12px', letterSpacing: '1px' }}>
          RECENT COMMAND EXECUTION AUDIT LOG
        </div>
        {history.length === 0 ? (
          <p style={{ color: 'var(--jarvis-muted)', fontSize: '12px' }}>No commands logged yet.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--jarvis-border)', color: 'var(--jarvis-muted)', textAlign: 'left' }}>
                  <th style={{ padding: '8px' }}>TIMESTAMP</th>
                  <th style={{ padding: '8px' }}>COMMAND</th>
                  <th style={{ padding: '8px' }}>STATUS</th>
                  <th style={{ padding: '8px' }}>DETAILS</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item) => (
                  <tr key={item.id} style={{ borderBottom: '1px solid rgba(0,229,255,0.1)' }}>
                    <td className="mono" style={{ padding: '8px', color: 'var(--jarvis-muted)' }}>{item.timestamp?.slice(11, 19)}</td>
                    <td className="mono" style={{ padding: '8px', color: brightColor }}>{item.command}</td>
                    <td style={{ padding: '8px' }}>
                      <span style={{ color: item.success ? 'var(--jarvis-green)' : 'var(--jarvis-red)', fontWeight: '700' }}>
                        {item.success ? 'SUCCESS' : 'FAILED'}
                      </span>
                    </td>
                    <td style={{ padding: '8px', color: 'var(--jarvis-text)' }}>{item.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
