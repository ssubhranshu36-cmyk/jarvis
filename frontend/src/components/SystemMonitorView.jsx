import React from 'react';

export default function SystemMonitorView({ telemetry, nightMode }) {
  if (!telemetry) {
    return (
      <div className="hud-panel" style={{ padding: '24px', textAlign: 'center' }}>
        <p style={{ color: 'var(--jarvis-muted)' }}>Awaiting telemetry stream from backend...</p>
      </div>
    );
  }

  const primaryColor = nightMode ? 'var(--jarvis-red)' : 'var(--jarvis-cyan)';
  const brightColor = nightMode ? 'var(--jarvis-red-bright)' : 'var(--jarvis-cyan-bright)';

  const formatUptime = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs}h ${mins}m ${secs}s`;
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
      {/* CPU Metric Card */}
      <div className="hud-panel reticle-corner" style={{ padding: '18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
          <span style={{ fontSize: '11px', color: 'var(--jarvis-muted)', letterSpacing: '1px' }}>CPU LOAD MATRIX</span>
          <span style={{ fontWeight: '700', color: brightColor }}>{telemetry.cpu?.percent}%</span>
        </div>
        {/* Progress bar */}
        <div style={{ width: '100%', height: '8px', background: 'rgba(3,7,18,0.8)', borderRadius: '4px', overflow: 'hidden', marginBottom: '12px' }}>
          <div style={{ width: `${telemetry.cpu?.percent || 0}%`, height: '100%', background: primaryColor, transition: 'width 0.5s ease' }} />
        </div>
        <div style={{ fontSize: '11px', color: 'var(--jarvis-muted)', display: 'flex', justifyContent: 'space-between' }}>
          <span>CORES: {telemetry.cpu?.cores} LOGICAL</span>
          <span>CLOCK: {telemetry.cpu?.frequency_mhz} MHz</span>
        </div>
      </div>

      {/* Memory Metric Card */}
      <div className="hud-panel reticle-corner" style={{ padding: '18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
          <span style={{ fontSize: '11px', color: 'var(--jarvis-muted)', letterSpacing: '1px' }}>RAM ALLOCATION</span>
          <span style={{ fontWeight: '700', color: brightColor }}>{telemetry.memory?.percent}%</span>
        </div>
        <div style={{ width: '100%', height: '8px', background: 'rgba(3,7,18,0.8)', borderRadius: '4px', overflow: 'hidden', marginBottom: '12px' }}>
          <div style={{ width: `${telemetry.memory?.percent || 0}%`, height: '100%', background: primaryColor, transition: 'width 0.5s ease' }} />
        </div>
        <div style={{ fontSize: '11px', color: 'var(--jarvis-muted)', display: 'flex', justifyContent: 'space-between' }}>
          <span>USED: {telemetry.memory?.used_gb} GB</span>
          <span>TOTAL: {telemetry.memory?.total_gb} GB</span>
        </div>
      </div>

      {/* Battery / Power Cell */}
      <div className="hud-panel reticle-corner" style={{ padding: '18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
          <span style={{ fontSize: '11px', color: 'var(--jarvis-muted)', letterSpacing: '1px' }}>POWER CELL</span>
          <span style={{ fontWeight: '700', color: telemetry.battery?.percent < 25 ? 'var(--jarvis-amber)' : brightColor }}>
            {telemetry.battery?.percent}%
          </span>
        </div>
        <div style={{ width: '100%', height: '8px', background: 'rgba(3,7,18,0.8)', borderRadius: '4px', overflow: 'hidden', marginBottom: '12px' }}>
          <div
            style={{
              width: `${telemetry.battery?.percent || 100}%`,
              height: '100%',
              background: telemetry.battery?.percent < 25 ? 'var(--jarvis-amber)' : primaryColor,
              transition: 'width 0.5s ease',
            }}
          />
        </div>
        <div style={{ fontSize: '11px', color: 'var(--jarvis-muted)', display: 'flex', justifyContent: 'space-between' }}>
          <span>STATUS: {telemetry.battery?.charging ? 'CHARGING // AC POWER' : 'DISCHARGING'}</span>
          <span>GRID: STABLE</span>
        </div>
      </div>

      {/* Disk Storage Card */}
      <div className="hud-panel reticle-corner" style={{ padding: '18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
          <span style={{ fontSize: '11px', color: 'var(--jarvis-muted)', letterSpacing: '1px' }}>SYSTEM DRIVE (C:)</span>
          <span style={{ fontWeight: '700', color: brightColor }}>{telemetry.disk?.percent}%</span>
        </div>
        <div style={{ width: '100%', height: '8px', background: 'rgba(3,7,18,0.8)', borderRadius: '4px', overflow: 'hidden', marginBottom: '12px' }}>
          <div style={{ width: `${telemetry.disk?.percent || 0}%`, height: '100%', background: primaryColor, transition: 'width 0.5s ease' }} />
        </div>
        <div style={{ fontSize: '11px', color: 'var(--jarvis-muted)', display: 'flex', justifyContent: 'space-between' }}>
          <span>USED: {telemetry.disk?.used_gb} GB</span>
          <span>TOTAL: {telemetry.disk?.total_gb} GB</span>
        </div>
      </div>

      {/* Host Environment Information */}
      <div className="hud-panel" style={{ gridColumn: '1 / -1', padding: '18px' }}>
        <div style={{ fontSize: '12px', fontWeight: '700', color: brightColor, marginBottom: '10px', letterSpacing: '1px' }}>
          LOCAL NODE ARCHITECTURE & ENVIRONMENT
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', fontSize: '12px' }}>
          <div><span style={{ color: 'var(--jarvis-muted)' }}>HOSTNAME:</span> <span className="mono">{telemetry.os?.hostname}</span></div>
          <div><span style={{ color: 'var(--jarvis-muted)' }}>OPERATING SYSTEM:</span> <span className="mono">{telemetry.os?.system} {telemetry.os?.release}</span></div>
          <div><span style={{ color: 'var(--jarvis-muted)' }}>ARCHITECTURE:</span> <span className="mono">{telemetry.os?.machine}</span></div>
          <div><span style={{ color: 'var(--jarvis-muted)' }}>SYSTEM UPTIME:</span> <span className="mono">{formatUptime(telemetry.uptime_seconds || 0)}</span></div>
        </div>
      </div>
    </div>
  );
}
