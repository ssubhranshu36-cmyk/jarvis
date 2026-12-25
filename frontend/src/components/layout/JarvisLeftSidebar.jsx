import React from 'react';
import { motion } from 'framer-motion';

export default function JarvisLeftSidebar({
  activeTab = 'dashboard',
  onSelectTab,
  isWsConnected = false,
  state = 'IDLE',
}) {
  const navItems = [
    {
      id: 'dashboard',
      num: '01',
      label: 'Dashboard',
      icon: (
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="3" />
          <line x1="12" y1="3" x2="12" y2="7" />
          <line x1="12" y1="17" x2="12" y2="21" />
          <line x1="3" y1="12" x2="7" y2="12" />
          <line x1="17" y1="12" x2="21" y2="12" />
        </svg>
      ),
    },
    {
      id: 'datasets',
      num: '02',
      label: 'Dataset Manager',
      icon: (
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
          <line x1="9" y1="7" x2="15" y2="7" />
          <line x1="9" y1="11" x2="15" y2="11" />
        </svg>
      ),
    },
    {
      id: 'tokenizer',
      num: '03',
      label: 'Tokenizer Studio',
      icon: (
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
          <polyline points="4 7 4 4 20 4 20 7" />
          <line x1="9" y1="20" x2="15" y2="20" />
          <line x1="12" y1="4" x2="12" y2="20" />
        </svg>
      ),
    },
    {
      id: 'model',
      num: '04',
      label: 'Model Studio',
      icon: (
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
          <polygon points="12 2 2 7 12 12 22 7 12 2" />
          <polyline points="2 17 12 22 22 17" />
          <polyline points="2 12 12 17 22 12" />
        </svg>
      ),
    },
    {
      id: 'training',
      num: '05',
      label: 'Training Studio',
      icon: (
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="12" r="10" />
          <polygon points="10 8 16 12 10 16 10 8" />
        </svg>
      ),
    },
    {
      id: 'evaluation',
      num: '06',
      label: 'Evaluation Studio',
      icon: (
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <polyline points="22 4 12 14.01 9 11.01" />
        </svg>
      ),
    },
    {
      id: 'checkpoints',
      num: '07',
      label: 'Checkpoint Manager',
      icon: (
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
          <polyline points="17 21 17 13 7 13 7 21" />
          <polyline points="7 3 7 8 15 8" />
        </svg>
      ),
    },
    {
      id: 'experiments',
      num: '08',
      label: 'Experiment Manager',
      icon: (
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
          <line x1="18" y1="20" x2="18" y2="10" />
          <line x1="12" y1="20" x2="12" y2="4" />
          <line x1="6" y1="20" x2="6" y2="14" />
        </svg>
      ),
    },
    {
      id: 'settings',
      num: '09',
      label: 'Settings',
      icon: (
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      ),
    },
  ];

  return (
    <aside className="w-56 h-full bg-gradient-to-r from-[#01040a]/80 via-[#020612]/35 to-transparent border-r border-cyan-400/20 flex flex-col justify-between select-none z-40 relative backdrop-blur-[3px]">
      {/* Top Branding Section with Holographic Arc Reactor */}
      <div className="p-4 border-b border-cyan-400/15 relative">
        {/* Subtle HUD corner bracket */}
        <div className="absolute top-1 left-1 w-2 h-2 border-t border-l border-cyan-400/60" />
        <div className="absolute top-1 right-1 w-2 h-2 border-t border-r border-cyan-400/30" />

        <div className="flex items-center gap-3">
          {/* Circular Glowing JARVIS Reactor Emblem */}
          <div className="relative w-9 h-9 flex items-center justify-center flex-shrink-0">
            {/* Outer Rotating Micro Ring */}
            <div
              className="absolute inset-0 rounded-full border border-dashed border-cyan-400/50"
              style={{ animation: 'spinCW 12s linear infinite' }}
            />
            {/* Middle Arc Indicator */}
            <div
              className="absolute w-7 h-7 rounded-full border-t-2 border-r border-cyan-300"
              style={{ animation: 'spinCCW 6s linear infinite' }}
            />
            {/* Inner Core Hotspot */}
            <div className="w-3 h-3 rounded-full bg-cyan-400 shadow-[0_0_12px_#00f0ff] animate-pulse" />
          </div>

          {/* Branding Texts */}
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="font-orbitron font-bold text-xs tracking-[0.24em] text-white text-glow">
                J.A.R.V.I.S.
              </span>
              <span className="text-[8px] px-1 py-0.2 rounded border border-cyan-400/50 text-cyan-300 font-mono bg-cyan-950/40">
                MK-VII
              </span>
            </div>
            <span className="text-[8px] font-mono tracking-[0.28em] text-cyan-400/70 uppercase">
              AI ASSISTANT
            </span>
          </div>
        </div>

        {/* System Connection Indicator */}
        <div className="mt-2.5 pt-2 border-t border-cyan-400/10 flex items-center justify-between text-[9px] font-mono">
          <div className="flex items-center gap-1.5">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isWsConnected ? 'bg-emerald-400 shadow-[0_0_6px_#10b981]' : 'bg-amber-400 shadow-[0_0_6px_#f59e0b]'
              }`}
            />
            <span className={isWsConnected ? 'text-emerald-300' : 'text-amber-300'}>
              {isWsConnected ? 'SYS: ONLINE' : 'SYS: STANDALONE'}
            </span>
          </div>
          <span className="text-[8px] text-cyan-400/50">SEC-LVL 4</span>
        </div>
      </div>

      {/* Vertical Navigation Options with Transparent Holographic Styling */}
      <nav className="flex-1 py-2 px-1.5 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded text-xs font-mono transition-all text-left group relative ${
                isActive
                  ? 'bg-gradient-to-r from-cyan-400/20 via-cyan-950/20 to-transparent text-cyan-200 font-semibold border-l-2 border-cyan-400 shadow-[inset_0_0_12px_rgba(0,240,255,0.12)]'
                  : 'text-slate-400 hover:text-cyan-200 hover:bg-cyan-950/20 border-l-2 border-transparent'
              }`}
            >
              {/* Technical Step Number */}
              <span className={`text-[9px] font-mono opacity-60 ${isActive ? 'text-cyan-300' : 'text-slate-500'}`}>
                {item.num}
              </span>

              {/* Icon with subtle glow */}
              <span
                className={`flex-shrink-0 transition-colors ${
                  isActive ? 'text-cyan-300 drop-shadow-[0_0_6px_rgba(0,240,255,0.7)]' : 'text-cyan-500/60 group-hover:text-cyan-300'
                }`}
              >
                {item.icon}
              </span>

              {/* Navigation Label */}
              <span className="tracking-wider flex-1 truncate text-[11px]">{item.label}</span>

              {/* Minimal Active Indicator Dot */}
              {isActive && (
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_6px_#00f0ff]" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Compact System-Ready Indicator */}
      <div className="p-3 border-t border-cyan-400/15 relative">
        <div className="absolute bottom-1 left-1 w-2 h-2 border-b border-l border-cyan-400/40" />
        <div className="absolute bottom-1 right-1 w-2 h-2 border-b border-r border-cyan-400/30" />

        <div className="flex items-center justify-between text-[9px] font-mono">
          <span className="text-cyan-400/60 tracking-wider">CORE STATUS</span>
          <span className="text-emerald-400 font-semibold tracking-wider flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            NOMINAL
          </span>
        </div>
        <div className="mt-1 text-[8px] font-mono text-cyan-400/50 flex justify-between">
          <span>LATENCY &lt;4ms</span>
          <span>FLUX 100%</span>
        </div>
      </div>
    </aside>
  );
}
