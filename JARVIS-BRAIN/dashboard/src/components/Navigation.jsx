import React from 'react';
import { 
  IconActivity, IconDatabase, IconKey, IconLayers, 
  IconPlay, IconShield, IconSave, IconCpu 
} from './Icons';

export default function Navigation({ activeTab, setActiveTab, trainingState }) {
  const tabs = [
    { id: 'overview', label: 'Overview / Control Center', icon: IconActivity },
    { id: 'datasets', label: 'Dataset Manager', icon: IconDatabase },
    { id: 'tokenizer', label: 'Tokenizer Studio', icon: IconKey },
    { id: 'model', label: 'Model Studio', icon: IconLayers },
    { id: 'training', label: 'Training Studio', icon: IconPlay },
    { id: 'evaluation', label: 'Evaluation Studio', icon: IconShield },
    { id: 'checkpoints', label: 'Checkpoint Manager', icon: IconSave },
    { id: 'experiments', label: 'Experiment Manager', icon: IconCpu }
  ];

  return (
    <aside className="w-64 border-r border-[#16243b] bg-[#070c17]/95 flex flex-col h-screen sticky top-0 select-none z-20">
      {/* Brand Header */}
      <div className="p-5 border-b border-[#16243b] flex items-center gap-3">
        <div className="w-9 h-9 rounded-md bg-cyan-500/10 border border-cyan-400 flex items-center justify-center shadow-[0_0_12px_rgba(0,240,255,0.3)]">
          <span className="font-tech font-bold text-cyan-400 text-lg">JB</span>
        </div>
        <div>
          <div className="font-tech text-base font-bold tracking-wider text-cyan-300">JARVIS-BRAIN</div>
          <div className="text-[10px] uppercase font-mono text-slate-400 tracking-wider">AI Training Station</div>
        </div>
      </div>

      {/* State Badge */}
      <div className="px-5 py-3 border-b border-[#16243b]/60 flex items-center justify-between text-xs font-mono">
        <span className="text-slate-400">STATE:</span>
        <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
          trainingState === 'RUNNING' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400 animate-pulse' :
          trainingState === 'PAUSED' ? 'bg-amber-500/20 text-amber-300 border border-amber-400' :
          trainingState === 'STOPPED' ? 'bg-rose-500/20 text-rose-300 border border-rose-400' :
          'bg-slate-700/30 text-slate-400 border border-slate-600'
        }`}>
          {trainingState || 'IDLE'}
        </span>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 py-4 px-3 space-y-1.5 overflow-y-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-md text-sm font-medium transition-all ${
                isActive
                  ? 'bg-cyan-500/15 text-cyan-300 border-l-2 border-cyan-400 shadow-[inset_0_0_12px_rgba(0,240,255,0.1)]'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <Icon size={17} className={isActive ? 'text-cyan-400' : 'text-slate-400'} />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Local Footnote */}
      <div className="p-4 border-t border-[#16243b] text-[11px] font-mono text-slate-500 space-y-1">
        <div>CORE: <span className="text-slate-300">PyTorch 2.15</span></div>
        <div>STATION: <span className="text-slate-300">127.0.0.1:8000</span></div>
        <div>EXTERNAL AI: <span className="text-emerald-400 font-bold">DISABLED (100% LOCAL)</span></div>
      </div>
    </aside>
  );
}
