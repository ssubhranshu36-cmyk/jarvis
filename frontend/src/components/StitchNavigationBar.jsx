import React from 'react';
import { motion } from 'framer-motion';

export default function StitchNavigationBar({
  activeTab = 'hud',
  onSelectTab,
  isWsConnected = false,
  state = 'IDLE',
}) {
  const tabs = [
    { id: 'hud', label: 'MAIN HUD' },
    { id: 'dashboard', label: 'DASHBOARD' },
    { id: 'brain', label: 'BRAIN STUDIO' },
    { id: 'memory', label: 'MEMORY' },
    { id: 'knowledge', label: 'KNOWLEDGE' },
    { id: 'system', label: 'SYSTEM' },
    { id: 'commands', label: 'COMMANDS' },
    { id: 'settings', label: 'SETTINGS' },
  ];

  return (
    <motion.nav
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="flex items-center gap-1 px-3 py-1 bg-[#011422]/90 border border-cyan-500/40 rounded-full backdrop-blur-md select-none shadow-[0_0_20px_rgba(0,243,255,0.15)] max-w-full overflow-x-auto"
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onSelectTab(tab.id)}
            className={`px-2.5 py-1 rounded-full text-[10px] tracking-[0.18em] hud-orbitron font-semibold uppercase transition-all whitespace-nowrap cursor-pointer ${
              isActive
                ? 'bg-cyan-500/30 border border-cyan-300 text-white shadow-[0_0_12px_rgba(0,243,255,0.6)] text-glow'
                : 'text-cyan-400/70 hover:text-cyan-200 hover:bg-cyan-950/40 border border-transparent'
            }`}
          >
            {tab.label}
          </button>
        );
      })}

      <div className="h-3 w-[1px] bg-cyan-500/30 mx-1 flex-shrink-0" />

      {/* WebSocket Status Indicator */}
      <div className="flex items-center gap-1.5 px-1.5 py-0.5 text-[9px] tracking-widest font-mono flex-shrink-0">
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            isWsConnected
              ? 'bg-cyan-400 animate-pulse'
              : 'bg-red-500 animate-ping'
          }`}
        />
        <span className={isWsConnected ? 'text-cyan-300' : 'text-red-400 font-bold'}>
          {isWsConnected ? 'SYNC' : 'OFFLINE'}
        </span>
      </div>
    </motion.nav>
  );
}
