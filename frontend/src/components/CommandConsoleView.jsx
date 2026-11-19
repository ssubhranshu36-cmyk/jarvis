import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

export default function CommandConsoleView({ nightMode, onCommandExecuted }) {
  const [activeTab, setActiveTab] = useState('apps'); // 'apps' | 'commands' | 'files' | 'audit'
  const [commandInput, setCommandInput] = useState('');
  const [auditLog, setAuditLog] = useState([]);
  const [lastResult, setLastResult] = useState(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [error, setError] = useState(null);
  const [pendingConfirmation, setPendingConfirmation] = useState(null);

  // Filesystem explorer state
  const [currentPath, setCurrentPath] = useState('.');
  const [dirItems, setDirItems] = useState([]);
  const [viewingFile, setViewingFile] = useState(null);

  const primaryColor = nightMode ? 'var(--jarvis-red)' : 'var(--jarvis-cyan)';
  const brightColor = nightMode ? 'var(--jarvis-red-bright)' : 'var(--jarvis-cyan-bright)';

  // Load audit history
  const loadAuditLog = async () => {
    try {
      const res = await api.getExecutionAudit(30);
      setAuditLog(res.audit || []);
    } catch (e) {
      console.warn('Failed to fetch audit log', e);
    }
  };

  useEffect(() => {
    loadAuditLog();
    if (activeTab === 'files') {
      handleListDir(currentPath);
    }
  }, [activeTab]);

  // Execute an action via execution engine
  const handleExecuteAction = async (action, params = {}, directive = null, confirmed = false) => {
    setIsExecuting(true);
    setError(null);
    setPendingConfirmation(null);

    try {
      const res = await api.executeAction({
        action,
        params,
        directive,
        confirmed,
      });

      setLastResult(res);
      loadAuditLog();

      if (onCommandExecuted) {
        onCommandExecuted({
          name: res.action || action,
          message: res.message || 'Operation executed successfully',
        });
      }

      if (action === 'LIST_DIR') {
        setDirItems(res.items || []);
        setCurrentPath(res.path || currentPath);
      } else if (action === 'READ_FILE') {
        setViewingFile(res);
      }
    } catch (err) {
      // Check if error is CONFIRMATION_REQUIRED
      if (err.message && err.message.includes('Explicit user confirmation required')) {
        // Extraction from err
        setError('DESTRUCTIVE OPERATION REQUIRES CONFIRMATION');
      } else {
        setError(err.message || 'Execution failed');
      }
    } finally {
      setIsExecuting(false);
    }
  };

  // Submit natural directive or command string
  const handleDirectiveSubmit = async (e) => {
    e?.preventDefault();
    if (!commandInput.trim()) return;

    const input = commandInput.trim();
    setIsExecuting(true);
    setError(null);
    setPendingConfirmation(null);

    try {
      const res = await api.executeAction({ directive: input });
      if (res.status === 'CONFIRMATION_REQUIRED') {
        setPendingConfirmation(res);
        setLastResult(res);
      } else {
        setLastResult(res);
        setCommandInput('');
        loadAuditLog();
        if (onCommandExecuted) {
          onCommandExecuted({
            name: res.action || 'DIRECTIVE',
            message: res.message || 'Action completed',
          });
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsExecuting(false);
    }
  };

  // Handle confirmation
  const handleConfirmAction = async (approved) => {
    if (!pendingConfirmation?.confirmation_token) return;

    setIsExecuting(true);
    setError(null);
    try {
      const res = await api.confirmAction(pendingConfirmation.confirmation_token, approved);
      setLastResult(res);
      setPendingConfirmation(null);
      loadAuditLog();
      if (onCommandExecuted) {
        onCommandExecuted({
          name: 'CONFIRMED_ACTION',
          message: res.message || (approved ? 'Operation approved' : 'Operation canceled'),
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsExecuting(false);
    }
  };

  // Filesystem explorer navigation
  const handleListDir = async (path) => {
    await handleExecuteAction('LIST_DIR', { path });
  };

  const handleReadFile = async (filePath) => {
    await handleExecuteAction('READ_FILE', { path: filePath });
  };

  // Allowlisted Applications
  const approvedApps = [
    { label: 'TERMINAL', key: 'terminal', desc: 'Command Prompt' },
    { label: 'POWERSHELL', key: 'powershell', desc: 'PowerShell Console' },
    { label: 'NOTEPAD', key: 'notepad', desc: 'Text Editor' },
    { label: 'CALCULATOR', key: 'calc', desc: 'System Calculator' },
    { label: 'TASK MANAGER', key: 'taskmgr', desc: 'Process Monitor' },
    { label: 'EXPLORER', key: 'explorer', desc: 'File Browser' },
    { label: 'CAMERA', key: 'camera', desc: 'Video Capture' },
    { label: 'SETTINGS', key: 'settings', desc: 'Windows Config' },
  ];

  // Allowlisted System Commands
  const approvedCommands = [
    { label: 'IPCONFIG', cmd: 'ipconfig', desc: 'Network TCP/IP Configuration' },
    { label: 'HOSTNAME', cmd: 'hostname', desc: 'Machine Host Identity' },
    { label: 'WHOAMI', cmd: 'whoami', desc: 'Logged-in User Account' },
    { label: 'PING 8.8.8.8', cmd: 'ping', args: ['8.8.8.8'], desc: 'Network Connectivity Probe' },
    { label: 'GIT STATUS', cmd: 'git status', desc: 'Working Tree Status' },
    { label: 'GIT BRANCH', cmd: 'git branch', desc: 'Active Branches' },
    { label: 'GIT LOG (5)', cmd: 'git log', desc: 'Recent 5 Commits' },
    { label: 'SYSTEM INFO', cmd: 'systeminfo', desc: 'Windows OS Specs' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', fontFamily: 'monospace' }}>
      {/* Header Banner */}
      <div
        className="hud-panel"
        style={{
          padding: '16px 20px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          borderLeft: '4px solid var(--jarvis-cyan)',
        }}
      >
        <div>
          <div className="hud-orbitron" style={{ fontSize: '13px', fontWeight: 'bold', color: brightColor, letterSpacing: '2px' }}>
            LOCAL EXECUTION FRAMEWORK // MK-VII COMMAND CENTER
          </div>
          <div style={{ fontSize: '11px', color: 'var(--jarvis-muted)', marginTop: '2px' }}>
            ZERO-TRUST SECURITY // STRICT ACTION ALLOWLIST // ISOLATED EXECUTION BOUNDARY
          </div>
        </div>

        {/* Tab Controls */}
        <div style={{ display: 'flex', gap: '6px' }}>
          {[
            { id: 'apps', label: 'APPLICATIONS' },
            { id: 'commands', label: 'SYSTEM CLI' },
            { id: 'files', label: 'FILESYSTEM' },
            { id: 'audit', label: 'AUDIT LOG' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`hud-btn ${activeTab === tab.id ? 'hud-btn-primary' : ''}`}
              style={{ fontSize: '10px', padding: '6px 12px' }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Confirmation Modal / Banner if Destructive Action Pending */}
      {pendingConfirmation && (
        <div
          style={{
            padding: '18px',
            background: 'rgba(255, 42, 42, 0.2)',
            border: '2px solid var(--jarvis-red)',
            borderRadius: '8px',
            boxShadow: '0 0 25px rgba(255, 42, 42, 0.3)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--jarvis-red-bright)', fontWeight: 'bold', fontSize: '13px' }}>
            <span>⚠️ CONFIRMATION REQUIRED: DESTRUCTIVE OPERATION DETECTED</span>
          </div>
          <p style={{ fontSize: '12px', color: 'var(--jarvis-text)', margin: '8px 0 14px' }}>
            {pendingConfirmation.message}
          </p>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={() => handleConfirmAction(true)}
              disabled={isExecuting}
              className="hud-btn"
              style={{ background: 'var(--jarvis-red)', color: '#fff', borderColor: 'var(--jarvis-red-bright)', fontWeight: 'bold' }}
            >
              ✓ CONFIRM & EXECUTE
            </button>
            <button
              onClick={() => handleConfirmAction(false)}
              disabled={isExecuting}
              className="hud-btn"
            >
              ✕ ABORT / CANCEL
            </button>
          </div>
        </div>
      )}

      {/* Natural Directive Input Bar */}
      <div className="hud-panel reticle-corner" style={{ padding: '16px' }}>
        <div style={{ fontSize: '10px', color: 'var(--jarvis-muted)', marginBottom: '8px', letterSpacing: '1px' }}>
          ALLOWLISTED DIRECTIVE DISPATCHER (NO ARBITRARY SHELL EXECUTION)
        </div>
        <form onSubmit={handleDirectiveSubmit} style={{ display: 'flex', gap: '10px' }}>
          <input
            type="text"
            className="hud-input"
            value={commandInput}
            onChange={(e) => setCommandInput(e.target.value)}
            placeholder="E.g. 'open notepad', 'run ipconfig', 'open https://google.com', 'read file package.json'..."
            disabled={isExecuting}
            style={{ flex: 1 }}
          />
          <button type="submit" className="hud-btn hud-btn-primary" disabled={isExecuting}>
            {isExecuting ? 'DISPATCHING...' : 'DISPATCH ↵'}
          </button>
        </form>

        {error && (
          <div
            style={{
              marginTop: '12px',
              padding: '10px',
              background: 'rgba(255,42,42,0.15)',
              border: '1px solid var(--jarvis-red)',
              borderRadius: '6px',
              fontSize: '11px',
              color: 'var(--jarvis-red-bright)',
            }}
          >
            ⚠️ SECURITY NOTICE: {error}
          </div>
        )}
      </div>

      {/* TAB 1: Approved Applications */}
      {activeTab === 'apps' && (
        <div className="hud-panel" style={{ padding: '18px' }}>
          <div style={{ fontSize: '11px', color: 'var(--jarvis-muted)', marginBottom: '12px', letterSpacing: '1px' }}>
            APPROVED WINDOWS DESKTOP APPLICATIONS (STRICT ALLOWLIST)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '10px' }}>
            {approvedApps.map((app) => (
              <button
                key={app.key}
                onClick={() => handleExecuteAction('OPEN_APP', { app: app.key })}
                disabled={isExecuting}
                className="hud-btn"
                style={{ textAlign: 'left', padding: '12px', display: 'flex', flexDirection: 'column', gap: '4px' }}
              >
                <div style={{ fontWeight: 'bold', color: brightColor }}>🚀 {app.label}</div>
                <div style={{ fontSize: '10px', color: 'var(--jarvis-muted)' }}>{app.desc}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: Allowlisted System Commands */}
      {activeTab === 'commands' && (
        <div className="hud-panel" style={{ padding: '18px' }}>
          <div style={{ fontSize: '11px', color: 'var(--jarvis-muted)', marginBottom: '12px', letterSpacing: '1px' }}>
            ALLOWLISTED SYSTEM DIAGNOSTICS & TELEMETRY CLI (RESTRICTED TO SAFE ARGUMENTS)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '10px' }}>
            {approvedCommands.map((cmd) => (
              <button
                key={cmd.label}
                onClick={() => handleExecuteAction('SYSTEM_CMD', { command: cmd.cmd, args: cmd.args })}
                disabled={isExecuting}
                className="hud-btn"
                style={{ textAlign: 'left', padding: '12px', display: 'flex', flexDirection: 'column', gap: '4px' }}
              >
                <div style={{ fontWeight: 'bold', color: brightColor }}>⚡ {cmd.label}</div>
                <div style={{ fontSize: '10px', color: 'var(--jarvis-muted)' }}>{cmd.desc}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: Filesystem Navigator & Permitted File Reader */}
      {activeTab === 'files' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* Path Header & Permitted Roots Quick Jumps */}
          <div className="hud-panel" style={{ padding: '14px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <div style={{ fontSize: '12px', color: brightColor, fontWeight: 'bold' }}>
              CONFINED ROOT: <span className="mono">{currentPath}</span>
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button onClick={() => handleListDir('.')} className="hud-btn" style={{ fontSize: '10px', padding: '4px 8px' }}>
                WORKSPACE
              </button>
              <button onClick={() => handleListDir('backend')} className="hud-btn" style={{ fontSize: '10px', padding: '4px 8px' }}>
                BACKEND
              </button>
              <button onClick={() => handleListDir('frontend')} className="hud-btn" style={{ fontSize: '10px', padding: '4px 8px' }}>
                FRONTEND
              </button>
              <button onClick={() => handleListDir('..')} className="hud-btn" style={{ fontSize: '10px', padding: '4px 8px' }}>
                LEVEL UP ↑
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: viewingFile ? '1fr 1fr' : '1fr', gap: '12px' }}>
            {/* Directory Listing */}
            <div className="hud-panel" style={{ padding: '14px', maxHeight: '380px', overflowY: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--jarvis-border)', color: 'var(--jarvis-muted)', textAlign: 'left' }}>
                    <th style={{ padding: '6px' }}>NAME</th>
                    <th style={{ padding: '6px' }}>SIZE</th>
                    <th style={{ padding: '6px' }}>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {dirItems.map((item, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid rgba(0,229,255,0.08)' }}>
                      <td style={{ padding: '6px', color: item.is_directory ? brightColor : 'var(--jarvis-text)' }}>
                        {item.is_directory ? '📁 ' : '📄 '} {item.name}
                      </td>
                      <td className="mono" style={{ padding: '6px', color: 'var(--jarvis-muted)' }}>
                        {item.is_directory ? 'DIR' : `${(item.size_bytes / 1024).toFixed(1)} KB`}
                      </td>
                      <td style={{ padding: '6px' }}>
                        {item.is_directory ? (
                          <button
                            onClick={() => handleListDir(item.path)}
                            className="hud-btn"
                            style={{ fontSize: '9px', padding: '2px 6px' }}
                          >
                            OPEN ➔
                          </button>
                        ) : item.readable ? (
                          <button
                            onClick={() => handleReadFile(item.path)}
                            className="hud-btn hud-btn-primary"
                            style={{ fontSize: '9px', padding: '2px 6px' }}
                          >
                            READ 👁
                          </button>
                        ) : (
                          <span style={{ color: 'var(--jarvis-muted)', fontSize: '9px' }}>LOCKED</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* File Viewer */}
            {viewingFile && (
              <div className="hud-panel" style={{ padding: '14px', display: 'flex', flexDirection: 'column', maxHeight: '380px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', borderBottom: '1px solid var(--jarvis-border)', paddingBottom: '6px' }}>
                  <div style={{ fontSize: '11px', color: brightColor, fontWeight: 'bold' }}>
                    VIEWING: {viewingFile.name} ({viewingFile.line_count} lines)
                  </div>
                  <button onClick={() => setViewingFile(null)} className="hud-btn" style={{ fontSize: '9px', padding: '2px 6px' }}>
                    ✕ CLOSE
                  </button>
                </div>
                <pre
                  style={{
                    flex: 1,
                    overflowY: 'auto',
                    fontSize: '10px',
                    color: 'var(--jarvis-cyan)',
                    background: 'rgba(0,0,0,0.5)',
                    padding: '8px',
                    borderRadius: '4px',
                    margin: 0,
                  }}
                >
                  {viewingFile.content}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Execution Audit Log */}
      {activeTab === 'audit' && (
        <div className="hud-panel" style={{ padding: '18px' }}>
          <div style={{ fontSize: '11px', color: 'var(--jarvis-muted)', marginBottom: '12px', letterSpacing: '1px' }}>
            IMMUTABLE SQLITE EXECUTION AUDIT TRAIL
          </div>
          {auditLog.length === 0 ? (
            <p style={{ color: 'var(--jarvis-muted)', fontSize: '12px' }}>No execution audits recorded yet.</p>
          ) : (
            <div style={{ overflowX: 'auto', maxHeight: '360px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--jarvis-border)', color: 'var(--jarvis-muted)', textAlign: 'left' }}>
                    <th style={{ padding: '6px' }}>TIME</th>
                    <th style={{ padding: '6px' }}>ACTION</th>
                    <th style={{ padding: '6px' }}>TARGET</th>
                    <th style={{ padding: '6px' }}>STATUS</th>
                    <th style={{ padding: '6px' }}>LATENCY</th>
                    <th style={{ padding: '6px' }}>CONFIRMED</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLog.map((log) => (
                    <tr key={log.id} style={{ borderBottom: '1px solid rgba(0,229,255,0.08)' }}>
                      <td className="mono" style={{ padding: '6px', color: 'var(--jarvis-muted)' }}>
                        {log.timestamp?.slice(11, 19)}
                      </td>
                      <td className="mono" style={{ padding: '6px', color: brightColor }}>
                        {log.action}
                      </td>
                      <td className="mono" style={{ padding: '6px', color: 'var(--jarvis-text)', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {log.target}
                      </td>
                      <td style={{ padding: '6px' }}>
                        <span style={{ color: log.success ? 'var(--jarvis-green)' : 'var(--jarvis-red)', fontWeight: 'bold' }}>
                          {log.success ? 'SUCCESS' : 'DENIED'}
                        </span>
                      </td>
                      <td className="mono" style={{ padding: '6px', color: 'var(--jarvis-muted)' }}>
                        {log.execution_time_ms} ms
                      </td>
                      <td style={{ padding: '6px', color: log.confirmed ? 'var(--jarvis-cyan)' : 'var(--jarvis-muted)' }}>
                        {log.requires_confirmation ? (log.confirmed ? 'YES' : 'PENDING') : 'N/A'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Output / Result Inspection Card */}
      {lastResult && (
        <div className="hud-panel" style={{ padding: '14px', borderLeft: '3px solid var(--jarvis-cyan)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: brightColor, marginBottom: '6px' }}>
            <span>EXECUTION RESULT // ACTION: {lastResult.action || 'COMPLETED'}</span>
            <span className="mono">{lastResult.execution_time_ms} ms</span>
          </div>
          <div style={{ fontSize: '12px', color: 'var(--jarvis-text)' }}>
            {lastResult.message}
          </div>
          {lastResult.stdout && (
            <pre
              style={{
                marginTop: '8px',
                padding: '8px',
                background: 'rgba(0,0,0,0.6)',
                borderRadius: '4px',
                color: 'var(--jarvis-cyan-bright)',
                fontSize: '10px',
                maxHeight: '160px',
                overflowY: 'auto',
                whiteSpace: 'pre-wrap',
              }}
            >
              {lastResult.stdout}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}
