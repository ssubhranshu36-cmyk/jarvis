import React, { useRef, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import HologramScene from './HologramScene';

export default function HolographicHud3D({ state = 'IDLE', onCoreClick }) {
  const waveCanvasRef = useRef(null);

  // Audio Waveform overlay inside center Arc Reactor core
  useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let wavePhase = 0;
    let animId;

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      const baseRadius = 48;

      wavePhase += 0.05;

      let amplitude = 2;
      const wavePoints = 40;

      if (state === 'LISTENING') {
        amplitude = 9 + Math.sin(wavePhase * 3) * 4;
      } else if (state === 'PROCESSING') {
        amplitude = 6 + Math.cos(wavePhase * 6) * 3;
      } else if (state === 'SPEAKING' || state === 'RESPONDING') {
        amplitude = 11 + Math.sin(wavePhase * 4.5) * 6;
      } else if (state === 'EXECUTING') {
        amplitude = 8;
      } else if (state === 'ERROR') {
        amplitude = 4 + (Math.random() - 0.5) * 6;
      } else if (state === 'DISCONNECTED') {
        amplitude = 0.8;
      }

      // Outer radial waveform
      ctx.beginPath();
      for (let i = 0; i <= wavePoints; i++) {
        const theta = (i / wavePoints) * Math.PI * 2;
        const offset = Math.sin(theta * 8 + wavePhase) * amplitude;
        const r = baseRadius + offset;
        const x = cx + Math.cos(theta) * r;
        const y = cy + Math.sin(theta) * r;

        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle =
        state === 'ERROR'
          ? '#ff2a2a'
          : state === 'DISCONNECTED'
          ? '#ff9e00'
          : '#00f3ff';
      ctx.lineWidth = 1.6;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 10;
      ctx.stroke();

      // Mirror inner counter-wave during voice activity
      if (state === 'LISTENING' || state === 'SPEAKING' || state === 'RESPONDING') {
        ctx.beginPath();
        for (let i = 0; i <= wavePoints; i++) {
          const theta = (i / wavePoints) * Math.PI * 2;
          const offset = Math.cos(theta * 10 - wavePhase * 1.5) * (amplitude * 0.7);
          const r = baseRadius - 14 + offset;
          const x = cx + Math.cos(theta) * r;
          const y = cy + Math.sin(theta) * r;

          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = 'rgba(0, 243, 255, 0.7)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animId);
  }, [state]);

  return (
    <div
      className="relative z-20 w-[92vmin] h-[92vmin] max-w-[1000px] max-h-[1000px] flex items-center justify-center cursor-pointer select-none"
      onClick={onCoreClick}
      title="Click Arc Reactor Core to cycle interface states"
    >
      {/* 3D WebGL Canvas Layer (Three.js / React Three Fiber) */}
      <Canvas
        camera={{ position: [0, 0, 7.5], fov: 45 }}
        dpr={[1, 2]}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
        }}
        style={{
          width: '100%',
          height: '100%',
          pointerEvents: 'auto',
          filter:
            state === 'ERROR'
              ? 'drop-shadow(0 0 35px rgba(255,42,42,0.8))'
              : state === 'DISCONNECTED'
              ? 'drop-shadow(0 0 15px rgba(255,158,0,0.4))'
              : 'drop-shadow(0 0 25px rgba(0,243,255,0.4))',
          transition: 'filter 0.5s ease',
        }}
      >
        <ambientLight intensity={0.4} />
        <HologramScene state={state} onCoreClick={onCoreClick} />
      </Canvas>

      {/* Voice Waveform Canvas directly overlaid inside Arc Reactor Core */}
      <canvas
        ref={waveCanvasRef}
        width="220"
        height="220"
        className="absolute pointer-events-none rounded-full z-25"
      />
    </div>
  );
}
