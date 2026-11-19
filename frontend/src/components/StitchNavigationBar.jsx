import React from 'react';

export default function StitchNavigationBar({
  activeTab = 'hud',
  onSelectTab,
  isWsConnected = false,
}) {
  const tabs = [
    { id: 'hud', label: 'HUD CORE' },
    { id: 'telemetry', label: 'TELEMETRY' },
    { id: 'commands', label: 'COMMANDS' },
    { id: 'voice', label: 'VOICE BUS' },
    { id: 'storage', label: 'STORAGE' },
    { id: 'diagnostics', label: 'DIAGNOSTICS' },
  ];

  return (
    <nav className="absolute top-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1.5 px-3 py-1 bg-[#011422]/70 border border-cyan-500/30 rounded-full backdrop-blur-md select-none">
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onSelectTab(tab.id)}
            className={`px-2.5 py-0.5 rounded-full text-[10px] tracking-[0.2em] hud-orbitron font-semibold uppercase transition-all cursor-pointer ${
              isActive
                ? 'bg-cyan-500/30 border border-cyan-300 text-white shadow-[0_0_12px_rgba(0,243,255,0.6)] text-glow'
                : 'text-cyan-400/70 hover:text-cyan-200 hover:bg-cyan-950/40 border border-transparent'
            }`}
          >
            {tab.label}
          </button>
        );
      })}

      <div className="h-3 w-[1px] bg-cyan-500/30 mx-1" />

      {/* WebSocket Status Indicator */}
      <div className="flex items-center gap-1.5 px-1.5 py-0.5 text-[9px] tracking-widest text-cyan-400/80 font-mono">
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            isWsConnected ? 'bg-cyan-400 animate-pulse' : 'bg-red-400'
          }`}
        />
        <span>{isWsConnected ? 'SYNC' : 'LINKING'}</span>
      </div>
    </nav>
  );
}
