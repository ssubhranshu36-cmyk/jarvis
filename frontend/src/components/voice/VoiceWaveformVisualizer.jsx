import React, { useEffect, useRef, useState } from 'react';
import { voiceManager } from '../../services/voice/voiceManager';

export default function VoiceWaveformVisualizer({
  state = 'IDLE',
  mode = 'bars', // 'bars' | 'oscilloscope'
  height = 90,
}) {
  const canvasRef = useRef(null);
  const [visualMode, setVisualMode] = useState(mode);
  const [dbLevel, setDbLevel] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId;

    const render = () => {
      const width = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, width, h);

      const freqData = voiceManager.getFrequencyData();
      const vol = voiceManager.getMicVolume();
      setDbLevel(vol);

      const isListening = state === 'LISTENING';
      const isSpeaking = state === 'SPEAKING';
      const isProcessing = state === 'PROCESSING';

      const barColor =
        state === 'ERROR'
          ? '#ff2a2a'
          : isListening
          ? '#00ffff'
          : isSpeaking
          ? '#00e1ff'
          : isProcessing
          ? '#00ffd5'
          : '#00f3ff';

      if (visualMode === 'bars') {
        // 48-bar frequency spectrum
        const barCount = 48;
        const barWidth = width / barCount - 1.5;
        const step = Math.floor(freqData.length / barCount);

        for (let i = 0; i < barCount; i++) {
          let magnitude = freqData[i * step] / 255;

          // If not active listening or speaking, gentle idle wave
          if (!isListening && !isSpeaking && !isProcessing) {
            magnitude = Math.sin(Date.now() * 0.003 + i * 0.2) * 0.15 + 0.18;
          }

          const barHeight = Math.max(3, magnitude * (h - 8));
          const x = i * (barWidth + 1.5);
          const y = h - barHeight;

          // Gradient bar
          const grad = ctx.createLinearGradient(0, y, 0, h);
          grad.addColorStop(0, barColor);
          grad.addColorStop(1, 'rgba(0, 119, 153, 0.2)');

          ctx.fillStyle = grad;
          ctx.shadowBlur = magnitude > 0.5 ? 8 : 2;
          ctx.shadowColor = barColor;
          ctx.fillRect(x, y, barWidth, barHeight);

          // Peak dot
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x, y - 2, barWidth, 1.5);
        }
      } else {
        // Oscilloscope wave mode
        ctx.beginPath();
        ctx.lineWidth = 2;
        ctx.strokeStyle = barColor;
        ctx.shadowBlur = 10;
        ctx.shadowColor = barColor;

        const sliceWidth = width / freqData.length;
        let x = 0;

        for (let i = 0; i < freqData.length; i++) {
          let v = freqData[i] / 128.0;
          if (!isListening && !isSpeaking) {
            v = Math.sin(Date.now() * 0.005 + i * 0.15) * 0.25 + 1.0;
          }
          const y = (v * h) / 2;

          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
          x += sliceWidth;
        }

        ctx.lineTo(width, h / 2);
        ctx.stroke();
      }

      animId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, [state, visualMode]);

  return (
    <div className="space-y-2 font-mono">
      <div className="flex items-center justify-between text-[11px] text-cyan-400/80">
        <div className="flex items-center gap-2">
          <span>VOICE FREQUENCY SPECTRUM:</span>
          <span className="font-bold text-cyan-200">{dbLevel}% VOL</span>
          <span
            className={`w-2 h-2 rounded-full ${
              state === 'LISTENING'
                ? 'bg-cyan-300 animate-ping'
                : state === 'SPEAKING'
                ? 'bg-cyan-400 animate-pulse'
                : 'bg-cyan-700'
            }`}
          />
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setVisualMode('bars')}
            className={`px-2 py-0.5 rounded text-[9px] uppercase cursor-pointer border ${
              visualMode === 'bars'
                ? 'bg-cyan-500/30 border-cyan-300 text-white'
                : 'bg-cyan-950/40 border-cyan-500/20 text-cyan-500 hover:text-cyan-300'
            }`}
          >
            SPECTRUM BARS
          </button>
          <button
            onClick={() => setVisualMode('oscilloscope')}
            className={`px-2 py-0.5 rounded text-[9px] uppercase cursor-pointer border ${
              visualMode === 'oscilloscope'
                ? 'bg-cyan-500/30 border-cyan-300 text-white'
                : 'bg-cyan-950/40 border-cyan-500/20 text-cyan-500 hover:text-cyan-300'
            }`}
          >
            OSCILLOSCOPE
          </button>
        </div>
      </div>

      <div className="relative w-full rounded bg-[#01101d] border border-cyan-500/30 p-2 overflow-hidden shadow-[inset_0_0_15px_rgba(0,243,255,0.06)]">
        <canvas
          ref={canvasRef}
          width={560}
          height={height}
          className="w-full block"
        />
      </div>
    </div>
  );
}
