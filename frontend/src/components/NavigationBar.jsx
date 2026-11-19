import React, { useState, useEffect } from 'react';

export default function NavigationBar({ activeTab, onSelectTab, nightMode, onToggleNightMode, isWsConnected }) {
  const [timeStr, setTimeStr] = useState('');

  useEffect(() => {
    const updateTime = () => {
      const d = new Date();
      setTimeStr(d.toLocaleTimeString());
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const tabs = [
    { id: 'hud', label: 'HUD CORE' },
    { id: 'system', label: 'SYSTEM MONITOR' },
    { id: 'commands', label: 'COMMANDS' },
    { id: 'voice', label: 'VOICE MATRIX' },
    { id: 'storage', label: 'LOCAL STORAGE' },
    { id: 'brain', label: 'BRAIN BOUNDARY' },
    { id: 'diagnostics', label: 'DIAGNOSTICS' },
  ];

  const primaryColor = nightMode ? 'var(--jarvis-red)' : 'var(--jarvis-cyan)';
  const brightColor = nightMode ? 'var(--jarvis-red-bright)' : 'var(--jarvis-cyan-bright)';

  return (
    <header className="hud-panel" style={{ margin: '14px 20px', padding: '10px 18px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        {/* Node Status & Brand */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              backgroundColor: isWsConnected ? 'var(--jarvis-green)' : 'var(--jarvis-amber)',
              boxShadow: isWsConnected ? '0 0 10px var(--jarvis-green)' : 'none',
            }}
          />
          <div>
            <div style={{ fontWeight: '700', fontSize: '14px', letterSpacing: '2px', color: brightColor }}>
              JARVIS MK-VII // WEB CORE
            </div>
            <div style={{ fontSize: '10px', color: 'var(--jarvis-muted)', letterSpacing: '1px' }}>
              PROTOCOL: {isWsConnected ? 'WS STREAM ONLINE' : 'CONNECTING...'} | {timeStr}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onSelectTab(tab.id)}
                className="hud-btn"
                style={{
                  background: isActive ? (nightMode ? 'rgba(255, 42, 42, 0.25)' : 'rgba(0, 229, 255, 0.25)') : 'transparent',
                  borderColor: isActive ? primaryColor : 'transparent',
                  color: isActive ? brightColor : 'var(--jarvis-muted)',
                  fontWeight: isActive ? '700' : '500',
                  padding: '6px 12px',
                  fontSize: '11px',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Tactical Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            onClick={onToggleNightMode}
            className="hud-btn"
            style={{
              borderColor: nightMode ? 'var(--jarvis-red)' : 'var(--jarvis-cyan-dim)',
              color: nightMode ? 'var(--jarvis-red-bright)' : 'var(--jarvis-cyan-bright)',
              padding: '6px 12px',
            }}
          >
            {nightMode ? '🔴 TACTICAL RED' : '🌐 NORMAL CYAN'}
          </button>
        </div>
      </div>
    </header>
  );
}
