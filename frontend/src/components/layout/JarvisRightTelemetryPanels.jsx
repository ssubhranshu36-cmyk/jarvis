import React from 'react';
import { motion } from 'framer-motion';

export default function JarvisRightTelemetryPanels({
  state = 'IDLE',
  telemetry = null,
  isWsConnected = false,
  recentActivities = [],
  currentTask = null,
}) {
  const allStates = [
    { key: 'IDLE', label: 'Idle', color: 'text-cyan-400', bg: 'bg-cyan-400/15' },
    { key: 'LISTENING', label: 'Listening', color: 'text-cyan-300', bg: 'bg-cyan-400/25' },
    { key: 'PROCESSING', label: 'Processing', color: 'text-teal-300', bg: 'bg-teal-400/25' },
    { key: 'EXECUTING', label: 'Executing', color: 'text-blue-300', bg: 'bg-blue-400/25' },
    { key: 'COMPLETED', label: 'Completed', color: 'text-emerald-400', bg: 'bg-emerald-400/25' },
    { key: 'ERROR', label: 'Error', color: 'text-rose-400', bg: 'bg-rose-400/25' },
  ];

  // Default activities if none provided
  const activities = recentActivities.length > 0 ? recentActivities : [
    { time: '19:48:12', text: 'Telemetry stream synchronized', type: 'system' },
    { time: '19:45:00', text: 'Voice frequency calibrated', type: 'voice' },
    { time: '19:42:35', text: 'Subsystem diagnostics passed', type: 'diagnostic' },
    { time: '19:40:10', text: 'Local FastAPI core online', type: 'core' },
  ];

  // Current task defaults & progress calculation
  const getTaskInfo = () => {
    switch (state) {
      case 'LISTENING':
        return {
          name: 'Acoustic Signal Processing',
          description: 'Receptive microphone array streaming input audio to buffer.',
          stateText: 'STREAMING',
          progress: 45,
          step: 'STEP 02/04',
        };
      case 'PROCESSING':
        return {
          name: 'Neural Directive Evaluation',
          description: 'Analyzing linguistic tokens and parsing action intents.',
          stateText: 'EVALUATING',
          progress: 78,
          step: 'STEP 03/04',
        };
      case 'EXECUTING':
        return {
          name: 'Local Action Protocol Execution',
          description: 'Executing confirmed system action via secure local runner.',
          stateText: 'EXECUTING',
          progress: 92,
          step: 'STEP 04/04',
        };
      case 'RESPONDING':
      case 'SPEAKING':
        return {
          name: 'Voice Telemetry Synthesis',
          description: 'Streaming outbound synthetic speech response to audio bus.',
          stateText: 'SYNTHESIS',
          progress: 88,
          step: 'STEP 04/04',
        };
      case 'ERROR':
        return {
          name: 'Subsystem Fault Recovery',
          description: 'Diagnostic alert raised. Standing by for user override.',
          stateText: 'FAULT',
          progress: 100,
          step: 'RECOVERY',
        };
      case 'IDLE':
      default:
        return {
          name: 'Acoustic & Telemetry Standby',
          description: 'Listening for wake-word "JARVIS" or manual directive input.',
          stateText: 'STANDBY',
          progress: 100,
          step: 'STANDBY',
        };
    }
  };

  const task = currentTask || getTaskInfo();

  // Hardware metrics
  const cpuPercent = telemetry?.cpu?.percent ?? telemetry?.cpu_usage ?? 14;
  const ramPercent = telemetry?.memory?.percent ?? telemetry?.memory_usage ?? 38;
  const ramUsedGb = telemetry?.memory?.used_gb ?? (telemetry?.memory_usage ? ((telemetry.memory_usage / 100) * 16).toFixed(1) : 6.1);
  const ramTotalGb = telemetry?.memory?.total_gb ?? 16.0;

  return (
    <aside className="w-76 h-full flex flex-col gap-2 p-2.5 overflow-y-auto select-none z-30 font-mono text-xs">
      {/* ======================================================== */}
      {/* PANEL 1: CURRENT STATUS (THIN HOLOGRAPHIC HUD PANEL)     */}
      {/* ======================================================== */}
      <div className="relative bg-cyan-950/15 border border-cyan-400/25 p-2.5 backdrop-blur-[2px]">
        {/* HUD Corner Accents */}
        <div className="absolute top-0 left-0 w-1.5 h-1.5 border-t border-l border-cyan-300" />
        <div className="absolute top-0 right-0 w-1.5 h-1.5 border-t border-r border-cyan-300" />
        <div className="absolute bottom-0 left-0 w-1.5 h-1.5 border-b border-l border-cyan-300" />
        <div className="absolute bottom-0 right-0 w-1.5 h-1.5 border-b border-r border-cyan-300" />

        <div className="flex items-center justify-between pb-1.5 border-b border-cyan-400/20">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_6px_#00f0ff]" />
            <span className="font-orbitron text-[10px] font-bold text-white tracking-widest uppercase">
              Current Status
            </span>
          </div>

          {/* Miniature Animated Arc Reactor Indicator */}
          <div className="relative w-5 h-5 flex items-center justify-center">
            <div
              className="absolute inset-0 rounded-full border border-dashed border-cyan-400/50"
              style={{ animation: 'spinCW 8s linear infinite' }}
            />
            <div
              className="absolute w-3.5 h-3.5 rounded-full border-t border-cyan-300"
              style={{ animation: 'spinCCW 4s linear infinite' }}
            />
            <div className={`w-1 h-1 rounded-full ${state === 'ERROR' ? 'bg-rose-500 shadow-[0_0_8px_#f43f5e]' : 'bg-cyan-400 shadow-[0_0_8px_#00f0ff]'}`} />
          </div>
        </div>

        {/* Status Grid List */}
        <div className="grid grid-cols-2 gap-1 mt-2">
          {allStates.map((s) => {
            const isCurrent = state === s.key || (s.key === 'COMPLETED' && state === 'RESPONDING');
            return (
              <div
                key={s.key}
                className={`px-1.5 py-1 text-[9px] flex items-center justify-between transition-all border ${
                  isCurrent
                    ? `${s.bg} border-cyan-300 font-semibold ${s.color} shadow-[0_0_8px_rgba(0,240,255,0.3)]`
                    : 'bg-black/30 border-cyan-500/10 text-slate-500'
                }`}
              >
                <span>{s.label}</span>
                {isCurrent && (
                  <span className="w-1 h-1 rounded-full bg-cyan-400 shadow-[0_0_4px_#00f0ff]" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ======================================================== */}
      {/* PANEL 2: ACTIVE TASK & TASK PROGRESS (THIN HOLOGRAPHIC)   */}
      {/* ======================================================== */}
      <div className="relative bg-cyan-950/15 border border-cyan-400/25 p-2.5 backdrop-blur-[2px]">
        {/* HUD Corner Accents */}
        <div className="absolute top-0 left-0 w-1.5 h-1.5 border-t border-l border-cyan-300" />
        <div className="absolute top-0 right-0 w-1.5 h-1.5 border-t border-r border-cyan-300" />
        <div className="absolute bottom-0 left-0 w-1.5 h-1.5 border-b border-l border-cyan-300" />
        <div className="absolute bottom-0 right-0 w-1.5 h-1.5 border-b border-r border-cyan-300" />

        <div className="flex items-center justify-between pb-1.5 border-b border-cyan-400/20">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_6px_#00f0ff]" />
            <span className="font-orbitron text-[10px] font-bold text-white tracking-widest uppercase">
              Active Task
            </span>
          </div>
          <span className="text-[8px] px-1 py-0.2 border border-cyan-400/40 text-cyan-300 font-bold uppercase bg-cyan-950/50">
            {task.stateText}
          </span>
        </div>

        <div className="mt-2 space-y-1">
          <div className="text-[10px] font-bold text-cyan-200 truncate">
            {task.name}
          </div>
          <div className="text-[9px] text-slate-400 leading-tight font-sans">
            {task.description}
          </div>

          {/* Task Progress Section */}
          <div className="pt-2 border-t border-cyan-400/10">
            <div className="flex justify-between text-[9px] text-cyan-300 font-mono mb-1">
              <span>TASK PROGRESS</span>
              <span className="text-cyan-200 font-bold">{task.progress}%</span>
            </div>
            {/* Segmented Holographic Bar */}
            <div className="w-full h-1.5 bg-black/50 border border-cyan-400/30 overflow-hidden flex">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-teal-300 transition-all duration-300 shadow-[0_0_6px_#00f0ff]"
                style={{ width: `${task.progress}%` }}
              />
            </div>
            <div className="text-[8px] text-cyan-400/50 flex justify-between mt-1">
              <span>STATUS: {task.step}</span>
              <span>NOMINAL</span>
            </div>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* PANEL 3: RECENT ACTIVITY (THIN HOLOGRAPHIC STREAM)       */}
      {/* ======================================================== */}
      <div className="relative bg-cyan-950/15 border border-cyan-400/25 p-2.5 backdrop-blur-[2px] flex-1 flex flex-col min-h-[140px]">
        {/* HUD Corner Accents */}
        <div className="absolute top-0 left-0 w-1.5 h-1.5 border-t border-l border-cyan-300" />
        <div className="absolute top-0 right-0 w-1.5 h-1.5 border-t border-r border-cyan-300" />
        <div className="absolute bottom-0 left-0 w-1.5 h-1.5 border-b border-l border-cyan-300" />
        <div className="absolute bottom-0 right-0 w-1.5 h-1.5 border-b border-r border-cyan-300" />

        <div className="flex items-center justify-between pb-1.5 border-b border-cyan-400/20">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_6px_#00f0ff]" />
            <span className="font-orbitron text-[10px] font-bold text-white tracking-widest uppercase">
              Recent Activity
            </span>
          </div>
          <span className="text-[8px] text-cyan-400/60 font-mono">STREAM</span>
        </div>

        <div className="mt-2 space-y-1.5 overflow-y-auto flex-1 max-h-40">
          {activities.map((act, i) => (
            <div key={i} className="flex items-start gap-1.5 text-[9px] pb-1 border-b border-cyan-400/10 last:border-0 font-mono">
              <span className="text-cyan-400/80 flex-shrink-0">
                {act.time}
              </span>
              <span className="text-slate-300 leading-tight truncate">
                {act.text}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* ======================================================== */}
      {/* PANEL 4: SYSTEM INFORMATION (THIN HOLOGRAPHIC METRICS)   */}
      {/* ======================================================== */}
      <div className="relative bg-cyan-950/15 border border-cyan-400/25 p-2.5 backdrop-blur-[2px]">
        {/* HUD Corner Accents */}
        <div className="absolute top-0 left-0 w-1.5 h-1.5 border-t border-l border-cyan-300" />
        <div className="absolute top-0 right-0 w-1.5 h-1.5 border-t border-r border-cyan-300" />
        <div className="absolute bottom-0 left-0 w-1.5 h-1.5 border-b border-l border-cyan-300" />
        <div className="absolute bottom-0 right-0 w-1.5 h-1.5 border-b border-r border-cyan-300" />

        <div className="flex items-center justify-between pb-1.5 border-b border-cyan-400/20">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_6px_#00f0ff]" />
            <span className="font-orbitron text-[10px] font-bold text-white tracking-widest uppercase">
              System Info
            </span>
          </div>
          <span className={`text-[8px] font-bold ${isWsConnected ? 'text-emerald-400' : 'text-amber-400'}`}>
            {isWsConnected ? 'SYNCED' : 'LOCAL'}
          </span>
        </div>

        <div className="mt-2 space-y-1.5">
          {/* CPU Bar Gauge */}
          <div>
            <div className="flex justify-between text-[9px] mb-0.5">
              <span className="text-slate-400">CPU LOAD</span>
              <span className="text-cyan-300 font-bold">{cpuPercent}%</span>
            </div>
            <div className="w-full h-1 bg-black/50 border border-cyan-400/30 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-teal-300 shadow-[0_0_4px_#00f0ff] transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(2, cpuPercent))}%` }}
              />
            </div>
          </div>

          {/* RAM Bar Gauge */}
          <div>
            <div className="flex justify-between text-[9px] mb-0.5">
              <span className="text-slate-400">RAM USAGE</span>
              <span className="text-cyan-300 font-bold">{ramUsedGb} / {ramTotalGb} GB ({ramPercent}%)</span>
            </div>
            <div className="w-full h-1 bg-black/50 border border-cyan-400/30 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-blue-300 shadow-[0_0_4px_#00f0ff] transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(2, ramPercent))}%` }}
              />
            </div>
          </div>

          {/* Connection & Status rows */}
          <div className="pt-1.5 border-t border-cyan-400/10 space-y-0.5 text-[9px]">
            <div className="flex justify-between">
              <span className="text-slate-400">STATUS</span>
              <span className="text-emerald-300 font-medium">ONLINE // NOMINAL</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">SOCKET</span>
              <span className={isWsConnected ? 'text-cyan-300' : 'text-amber-300'}>
                {isWsConnected ? '127.0.0.1:8000' : 'STANDBY'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
