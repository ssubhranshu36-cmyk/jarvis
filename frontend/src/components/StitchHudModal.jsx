import React, { useEffect } from 'react';

export default function StitchHudModal({ title, subtitle, onClose, children }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/60 backdrop-blur-md animate-fade-in">
      <div
        className="relative w-full max-w-4xl max-h-[85vh] flex flex-col bg-[#020d18]/90 border border-cyan-400/50 rounded-lg shadow-[0_0_40px_rgba(0,243,255,0.25)] overflow-hidden"
        style={{
          boxShadow: '0 0 40px rgba(0,243,255,0.25), inset 0 0 20px rgba(0,243,255,0.06)',
        }}
      >
        {/* Reticle corner accents */}
        <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-cyan-300" />
        <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-cyan-300" />
        <div className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-cyan-300" />
        <div className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-cyan-300" />

        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-cyan-500/30 bg-[#011422]/80 select-none">
          <div className="flex items-center space-x-3">
            <span className="w-2 h-2 bg-cyan-400 rounded-full animate-pulse" />
            <div>
              <h2 className="hud-orbitron text-sm font-bold text-cyan-200 tracking-[0.2em] text-glow">
                {title}
              </h2>
              {subtitle && (
                <div className="text-[10px] text-cyan-400/60 font-mono tracking-wider">
                  {subtitle}
                </div>
              )}
            </div>
          </div>

          <button
            onClick={onClose}
            className="px-3 py-1 text-[10px] hud-orbitron font-semibold uppercase tracking-widest text-cyan-400 hover:text-white bg-cyan-950/60 hover:bg-cyan-900 border border-cyan-500/40 rounded transition-all cursor-pointer shadow-[0_0_8px_rgba(0,243,255,0.3)]"
          >
            DISMISS [ESC]
          </button>
        </div>

        {/* Modal Body Content */}
        <div className="flex-1 p-6 overflow-y-auto text-cyan-300 font-mono text-xs">
          {children}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-6 py-2 border-t border-cyan-500/20 bg-[#010c16]/70 text-[9px] text-cyan-500/60 tracking-widest select-none">
          <span>SUBSYSTEM LINK: ENCRYPTED // ACTIVE</span>
          <span>PROTOCOL: J.A.R.V.I.S. MK-VII</span>
        </div>
      </div>
    </div>
  );
}
