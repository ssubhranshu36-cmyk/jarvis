import React, { useState, useEffect } from 'react';

export default function StitchTelemetryCorners({ state = 'IDLE', telemetry = null }) {
  const [clock, setClock] = useState('00:00:00.00 UTC');

  useEffect(() => {
    let animId;
    const update = () => {
      const now = new Date();
      const h = String(now.getUTCHours()).padStart(2, '0');
      const m = String(now.getUTCMinutes()).padStart(2, '0');
      const s = String(now.getUTCSeconds()).padStart(2, '0');
      const ms = String(Math.floor(now.getUTCMilliseconds() / 10)).padStart(2, '0');
      setClock(`${h}:${m}:${s}.${ms} UTC`);
      animId = requestAnimationFrame(update);
    };
    animId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(animId);
  }, []);

  const cpuPercent = telemetry?.cpu?.percent ?? 14.2;
  const coreSyncVal = state === 'EXECUTING' || state === 'SUCCESS' ? '100.0%' : '99.984%';

  return (
    <>
      {/* Top Left: System Matrix & Malibu Location */}
      <div className="absolute top-6 left-8 z-30 pointer-events-none text-[10px] tracking-[0.2em] text-cyan-400/70 space-y-1">
        <div className="flex items-center space-x-2">
          <span className="inline-block w-2 h-2 bg-cyan-400 animate-ping rounded-full" />
          <span className="hud-orbitron text-xs font-bold text-cyan-300">J.A.R.V.I.S. // MK-VII</span>
          <span className="text-[9px] px-1.5 py-0.5 border border-cyan-500/40 text-cyan-300 bg-cyan-950/40 rounded">
            ONLINE
          </span>
        </div>
        <div className="text-cyan-500/60 text-[9px] font-mono">
          SYS_LOC: 34.0049°N, 118.8093°W // PT_MALIBU
        </div>
        <div className="text-cyan-400/70 text-[9px]">
          CORE_SYNC: <span className="text-cyan-300 font-bold">{coreSyncVal}</span> [NOMINAL]
        </div>
        <div className="text-cyan-500/50 text-[9px]">RECOGNITION_MATRIX: ACTIVE_V8.2</div>
      </div>

      {/* Top Right: Real-time UTC Microsecond Clock & Layer Diagnostics */}
      <div className="absolute top-6 right-8 z-30 pointer-events-none text-right text-[10px] tracking-[0.2em] text-cyan-400/70 space-y-1">
        <div className="hud-orbitron text-xs font-bold text-cyan-300 tracking-wider">
          {clock}
        </div>
        <div className="text-cyan-500/60 text-[9px]">DIAGNOSTIC_FRAME: 60.0 FPS</div>
        <div className="text-cyan-400/70 text-[9px]">HOLOGRAPHIC_HUD_LAYER: 16-DCON</div>
        <div className="text-cyan-500/50 text-[9px]">BANDWIDTH: 412.8 TB/S // SECURE</div>
      </div>

      {/* Bottom Left: Quantum Coherence & Live State */}
      <div className="absolute bottom-6 left-8 z-30 pointer-events-none text-[9px] tracking-[0.2em] text-cyan-500/60 space-y-1">
        <div>RADIAL_TOLERANCE: 0.00014 µm</div>
        <div>OPTICAL_PHASE: COHERENT_QUANTUM</div>
        <div className="flex items-center gap-1.5 text-cyan-400/80">
          <span className="inline-block w-1.5 h-1.5 bg-cyan-400 rounded-sm" />
          <span>STATE:</span>{' '}
          <span className="hud-orbitron font-semibold text-cyan-200 uppercase">{state}</span>
        </div>
      </div>

      {/* Bottom Right: Synapse Load & Bus Protocol */}
      <div className="absolute bottom-6 right-8 z-30 pointer-events-none text-right text-[9px] tracking-[0.2em] text-cyan-500/60 space-y-1">
        <div>
          SYNAPSE_LOAD:{' '}
          <span className="text-cyan-300 font-mono font-bold">{cpuPercent}%</span>
        </div>
        <div>AUDIO_BUS: WEB_SPEECH_RECEPTIVE</div>
        <div>PROTOCOLS: TARK_OVERRIDE_ENABLED</div>
      </div>
    </>
  );
}
