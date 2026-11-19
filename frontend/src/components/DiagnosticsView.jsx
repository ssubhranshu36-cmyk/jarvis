import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

export default function DiagnosticsView({ nightMode }) {
  const [healthData, setHealthData] = useState(null);
  const [diagnosticsData, setDiagnosticsData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const primaryColor = nightMode ? 'var(--jarvis-red)' : 'var(--jarvis-cyan)';
  const brightColor = nightMode ? 'var(--jarvis-red-bright)' : 'var(--jarvis-cyan-bright)';

  const refreshDiagnostics = async () => {
    setIsLoading(true);
    try {
      const [h, d] = await Promise.all([api.getHealth(), api.getDiagnostics()]);
      setHealthData(h);
      setDiagnosticsData(d);
    } catch (e) {
      console.warn('Diagnostics fetch failed', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshDiagnostics();
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Health Overview */}
      <div className="hud-panel reticle-corner" style={{ padding: '18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <div>
            <div style={{ fontSize: '13px', fontWeight: '700', color: brightColor }}>
              SYSTEM DIAGNOSTICS & MODULE READINESS
            </div>
            <div style={{ fontSize: '11px', color: 'var(--jarvis-muted)', marginTop: '2px' }}>
              OVERALL STATUS: <span style={{ color: 'var(--jarvis-green)', fontWeight: '700' }}>{healthData?.status || 'CHECKING...'}</span>
            </div>
          </div>
          <button onClick={refreshDiagnostics} disabled={isLoading} className="hud-btn">
            {isLoading ? 'PROBING...' : '🔄 RUN FULL PROBE'}
          </button>
        </div>

        {healthData?.modules && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
            {Object.entries(healthData.modules).map(([mod, state]) => (
              <div
                key={mod}
                style={{
                  padding: '10px 14px',
                  background: 'var(--jarvis-card)',
                  borderRadius: '6px',
                  border: '1px solid var(--jarvis-border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{ fontSize: '11px', color: 'var(--jarvis-muted)' }}>{mod.toUpperCase()}</span>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: '700',
                    color: state.includes('ONLINE') || state.includes('ENABLED') || state.includes('INITIALIZED') ? 'var(--jarvis-green)' : 'var(--jarvis-amber)',
                  }}
                >
                  {state}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Structured Diagnostics Log Stream */}
      <div className="hud-panel" style={{ padding: '18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <span style={{ fontSize: '12px', fontWeight: '700', color: brightColor, letterSpacing: '1px' }}>
            STRUCTURED DIAGNOSTIC LOG STREAM ({diagnosticsData?.recent_logs?.length || 0})
          </span>
          <span className="mono" style={{ fontSize: '10px', color: 'var(--jarvis-muted)' }}>
            DATABASE: {diagnosticsData?.storage_db}
          </span>
        </div>

        <div
          style={{
            maxHeight: '340px',
            overflowY: 'auto',
            background: 'rgba(3, 7, 18, 0.85)',
            border: '1px solid var(--jarvis-border)',
            borderRadius: '6px',
            padding: '10px',
            fontSize: '11px',
          }}
        >
          {diagnosticsData?.recent_logs?.length > 0 ? (
            diagnosticsData.recent_logs.map((log, idx) => (
              <div
                key={idx}
                style={{
                  padding: '4px 0',
                  borderBottom: '1px solid rgba(0,229,255,0.06)',
                  fontFamily: 'Share Tech Mono',
                }}
              >
                <span style={{ color: 'var(--jarvis-muted)' }}>[{log.timestamp?.slice(11, 19)}] </span>
                <span
                  style={{
                    color: log.level === 'ERROR' ? 'var(--jarvis-red)' : log.level === 'WARNING' ? 'var(--jarvis-amber)' : 'var(--jarvis-cyan)',
                    fontWeight: '700',
                  }}
                >
                  [{log.level}]
                </span>{' '}
                <span style={{ color: 'var(--jarvis-cyan-bright)' }}>[{log.module}]</span>: {log.message}
              </div>
            ))
          ) : (
            <p style={{ color: 'var(--jarvis-muted)', textAlign: 'center', padding: '16px' }}>
              No diagnostic logs recorded yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
