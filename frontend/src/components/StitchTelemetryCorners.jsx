import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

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

  const cpuPercent = telemetry?.cpu?.percent ?? (state === 'PROCESSING' ? 78.4 : 14.2);
  const coreSyncVal =
    state === 'EXECUTING'
      ? '100.0%'
      : state === 'ERROR'
      ? '42.115%'
      : state === 'DISCONNECTED'
      ? '0.000%'
      : '99.984%';

  const isError = state === 'ERROR';
  const isDisconnected = state === 'DISCONNECTED';

  const primaryTextColor = isError
    ? 'text-red-400'
    : isDisconnected
    ? 'text-amber-400'
    : 'text-cyan-400/70';

  const brightTextColor = isError
    ? 'text-red-300'
    : isDisconnected
    ? 'text-amber-300'
    : 'text-cyan-300';

  return (
    <>
      {/* Top Left: System Matrix & Malibu Location */}
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{
          opacity: 1,
          x: 0,
          y: [0, -3, 0],
        }}
        transition={{
          y: { duration: 6, repeat: Infinity, ease: 'easeInOut' },
          opacity: { duration: 0.6 },
        }}
        className={`absolute top-6 left-8 z-30 pointer-events-none text-[10px] tracking-[0.2em] space-y-1 ${primaryTextColor}`}
      >
        <div className="flex items-center space-x-2">
          <span
            className={`inline-block w-2 h-2 rounded-full ${
              isError
                ? 'bg-red-500 animate-ping'
                : isDisconnected
                ? 'bg-amber-500 animate-pulse'
                : 'bg-cyan-400 animate-ping'
            }`}
          />
          <span className={`hud-orbitron text-xs font-bold ${brightTextColor}`}>
            J.A.R.V.I.S. // MK-VII
          </span>
          <span
            className={`text-[9px] px-1.5 py-0.5 border rounded uppercase ${
              isError
                ? 'border-red-500/50 text-red-300 bg-red-950/40'
                : isDisconnected
                ? 'border-amber-500/50 text-amber-300 bg-amber-950/40'
                : 'border-cyan-500/40 text-cyan-300 bg-cyan-950/40'
            }`}
          >
            {state}
          </span>
        </div>
        <div className="text-[9px] font-mono opacity-60">
          SYS_LOC: 34.0049°N, 118.8093°W // PT_MALIBU
        </div>
        <div className="text-[9px]">
          CORE_SYNC:{' '}
          <span className={`font-bold ${brightTextColor}`}>{coreSyncVal}</span>{' '}
          [{isError ? 'FAULT' : isDisconnected ? 'OFFLINE' : 'NOMINAL'}]
        </div>
        <div className="text-[9px] opacity-75">
          AI_BRAIN_ADAPTER:{' '}
          <span className="font-semibold text-amber-400">
            BOUNDARY ONLY // NO AI CONNECTED
          </span>
        </div>
      </motion.div>

      {/* Top Right: Real-time UTC Microsecond Clock & Layer Diagnostics */}
      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{
          opacity: 1,
          x: 0,
          y: [0, -3.5, 0],
        }}
        transition={{
          y: { duration: 6.5, repeat: Infinity, ease: 'easeInOut', delay: 0.5 },
          opacity: { duration: 0.6 },
        }}
        className={`absolute top-6 right-8 z-30 pointer-events-none text-right text-[10px] tracking-[0.2em] space-y-1 ${primaryTextColor}`}
      >
        <div className={`hud-orbitron text-xs font-bold tracking-wider ${brightTextColor}`}>
          {clock}
        </div>
        <div className="text-[9px] opacity-60">
          DIAGNOSTIC_FRAME: {isDisconnected ? 'PAUSED' : '60.0 FPS'}
        </div>
        <div className="text-[9px]">
          WEBGL_RENDERER:{' '}
          <span className={brightTextColor}>THREE.JS + R3F ACTIVE</span>
        </div>
        <div className="text-[9px] opacity-60">
          BANDWIDTH: {isDisconnected ? '0.0 TB/S [LINK LOSS]' : '412.8 TB/S // SECURE'}
        </div>
      </motion.div>

      {/* Bottom Left: Quantum Coherence & Live State */}
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{
          opacity: 1,
          x: 0,
          y: [0, 3, 0],
        }}
        transition={{
          y: { duration: 7, repeat: Infinity, ease: 'easeInOut', delay: 1.0 },
          opacity: { duration: 0.6 },
        }}
        className={`absolute bottom-6 left-8 z-30 pointer-events-none text-[9px] tracking-[0.2em] space-y-1 ${primaryTextColor}`}
      >
        <div>RADIAL_TOLERANCE: 0.00014 µm</div>
        <div>OPTICAL_PHASE: {isError ? 'DECOHERENT' : 'COHERENT_QUANTUM'}</div>
        <div className="flex items-center gap-1.5 opacity-90">
          <span
            className={`inline-block w-1.5 h-1.5 rounded-sm ${
              isError
                ? 'bg-red-400'
                : isDisconnected
                ? 'bg-amber-400'
                : 'bg-cyan-400'
            }`}
          />
          <span>STATE:</span>{' '}
          <span
            className={`hud-orbitron font-bold uppercase ${brightTextColor}`}
          >
            {state}
          </span>
        </div>
      </motion.div>

      {/* Bottom Right: Synapse Load & Bus Protocol */}
      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{
          opacity: 1,
          x: 0,
          y: [0, 3.5, 0],
        }}
        transition={{
          y: { duration: 7.2, repeat: Infinity, ease: 'easeInOut', delay: 1.5 },
          opacity: { duration: 0.6 },
        }}
        className={`absolute bottom-6 right-8 z-30 pointer-events-none text-right text-[9px] tracking-[0.2em] space-y-1 ${primaryTextColor}`}
      >
        <div>
          SYNAPSE_LOAD:{' '}
          <span className={`font-mono font-bold ${brightTextColor}`}>
            {cpuPercent}%
          </span>
        </div>
        <div>
          AUDIO_BUS:{' '}
          {state === 'LISTENING'
            ? 'STREAMING INBOUND'
            : state === 'SPEAKING'
            ? 'STREAMING OUTBOUND'
            : 'RECEPTIVE'}
        </div>
        <div>
          CORE_INTERFACE:{' '}
          {isDisconnected ? 'DISCONNECTED (STANDBY)' : 'ONLINE // VERIFIED'}
        </div>
      </motion.div>
    </>
  );
}
