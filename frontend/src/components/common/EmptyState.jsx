import React from 'react';

export default function EmptyState({
  title = 'NO RECORDS FOUND',
  description = 'Subsystem repository is currently empty.',
  icon = '📡',
  actionLabel,
  onAction,
}) {
  return (
    <div className="flex flex-col items-center justify-center p-8 text-center border border-dashed border-cyan-500/30 rounded-lg bg-cyan-950/10 backdrop-blur-sm space-y-3 font-mono">
      <div className="text-3xl filter drop-shadow-[0_0_8px_#00f3ff]">{icon}</div>
      <div>
        <div className="hud-orbitron text-xs font-bold text-cyan-300 tracking-[0.2em] uppercase">
          {title}
        </div>
        <p className="text-[11px] text-cyan-500/70 tracking-wider mt-1 max-w-sm">
          {description}
        </p>
      </div>
      {actionLabel && (
        <button
          onClick={onAction}
          className="mt-2 px-3 py-1 text-[10px] hud-orbitron uppercase tracking-widest text-cyan-300 hover:text-white bg-cyan-950/60 hover:bg-cyan-800 border border-cyan-400/40 rounded transition-all cursor-pointer shadow-[0_0_10px_rgba(0,243,255,0.2)]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
