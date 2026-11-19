import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

export default function BrainBoundaryView({ nightMode }) {
  const [brainInfo, setBrainInfo] = useState(null);
  const [directiveInput, setDirectiveInput] = useState('Initiate neural cognition probe');
  const [boundaryResponse, setBoundaryResponse] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const primaryColor = nightMode ? 'var(--jarvis-red)' : 'var(--jarvis-cyan)';
  const brightColor = nightMode ? 'var(--jarvis-red-bright)' : 'var(--jarvis-cyan-bright)';

  useEffect(() => {
    api.getBrainInfo()
      .then(setBrainInfo)
      .catch((e) => console.warn('Brain info error', e));
  }, []);

  const handleTestBoundary = async (e) => {
    e.preventDefault();
    if (!directiveInput.trim()) return;

    setIsLoading(true);
    try {
      const res = await api.sendBrainDirective(directiveInput);
      setBoundaryResponse(res);
    } catch (err) {
      setBoundaryResponse({ status: 'ERROR', message: err.message });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Boundary Architecture Card */}
      <div className="hud-panel reticle-corner" style={{ padding: '18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <div>
            <div style={{ fontSize: '13px', fontWeight: '700', color: brightColor }}>
              FUTURE BRAIN INTEGRATION ADAPTER (INTEGRATION BOUNDARY)
            </div>
            <div style={{ fontSize: '11px', color: 'var(--jarvis-muted)', marginTop: '2px' }}>
              SPECIFICATION: Empty Boundary Interface (Phase 2 Architectural Scaffold)
            </div>
          </div>
          <div
            style={{
              padding: '4px 10px',
              borderRadius: '4px',
              background: 'rgba(255, 179, 0, 0.15)',
              border: '1px solid var(--jarvis-amber)',
              color: 'var(--jarvis-amber)',
              fontSize: '11px',
              fontWeight: '700',
              fontFamily: 'Share Tech Mono',
            }}
          >
            NO AI BRAIN ATTACHED
          </div>
        </div>

        <p style={{ fontSize: '13px', color: 'var(--jarvis-text)', lineHeight: '20px', marginBottom: '14px' }}>
          In accordance with Phase 2 requirements, this module serves strictly as an abstract integration boundary
          (<code>BrainAdapterInterface</code>). It defines contract signatures for future cognitive attachment
          (e.g., LLM inference, embedding retrieval, memory synthesis) without embedding any AI models or unauthorized brains.
        </p>

        {brainInfo && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px', padding: '12px', background: 'var(--jarvis-card)', borderRadius: '6px', fontSize: '12px' }}>
            <div><span style={{ color: 'var(--jarvis-muted)' }}>ADAPTER:</span> <span className="mono">{brainInfo.name}</span></div>
            <div><span style={{ color: 'var(--jarvis-muted)' }}>STATUS:</span> <span className="mono" style={{ color: 'var(--jarvis-amber)' }}>{brainInfo.status}</span></div>
            <div><span style={{ color: 'var(--jarvis-muted)' }}>ATTACHED:</span> <span className="mono">{brainInfo.connected ? 'TRUE' : 'FALSE (BOUNDARY ONLY)'}</span></div>
            <div><span style={{ color: 'var(--jarvis-muted)' }}>ARCHITECTURE:</span> <span className="mono">{brainInfo.architecture}</span></div>
          </div>
        )}
      </div>

      {/* Boundary Directive Dispatch Test */}
      <div className="hud-panel" style={{ padding: '18px' }}>
        <div style={{ fontSize: '11px', color: 'var(--jarvis-muted)', marginBottom: '10px', letterSpacing: '1px' }}>
          PROBE INTEGRATION BOUNDARY DISPATCH
        </div>
        <form onSubmit={handleTestBoundary} style={{ display: 'flex', gap: '10px', marginBottom: '14px' }}>
          <input
            type="text"
            className="hud-input"
            value={directiveInput}
            onChange={(e) => setDirectiveInput(e.target.value)}
            placeholder="Enter directive to probe boundary..."
          />
          <button type="submit" className="hud-btn hud-btn-primary" disabled={isLoading}>
            {isLoading ? 'DISPATCHING...' : 'TEST BOUNDARY'}
          </button>
        </form>

        {boundaryResponse && (
          <div style={{ padding: '14px', background: 'var(--jarvis-card)', border: '1px solid var(--jarvis-border)', borderRadius: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: brightColor, marginBottom: '6px' }}>
              <span>BOUNDARY RESPONSE: {boundaryResponse.status}</span>
              <span className="mono">{boundaryResponse.timestamp?.slice(11, 19)} UTC</span>
            </div>
            <div style={{ fontSize: '13px', color: 'var(--jarvis-text)', lineHeight: '18px' }}>
              "{boundaryResponse.message}"
            </div>
            <div style={{ marginTop: '8px', fontSize: '11px', color: 'var(--jarvis-muted)' }}>
              DIRECTIVE: <span className="mono">{boundaryResponse.directive}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
