import React, { useState, useEffect } from 'react';
import HudCard from '../common/HudCard';
import MetricGauge from '../common/MetricGauge';
import StatusIndicator from '../common/StatusIndicator';
import EmptyState from '../common/EmptyState';
import { api } from '../../services/api';

export default function DashboardView({ telemetry, isWsConnected, onNavigate }) {
  const [commandHistory, setCommandHistory] = useState([]);
  const [voiceStatus, setVoiceStatus] = useState(null);
  const [storageCount, setStorageCount] = useState(0);

  useEffect(() => {
    // Fetch real recent command history
    api.getCommandHistory(6)
      .then((res) => setCommandHistory(res.history || []))
      .catch((e) => console.warn('Command history fetch error', e));

    // Fetch voice status
    api.getVoiceStatus()
      .then(setVoiceStatus)
      .catch((e) => console.warn('Voice status fetch error', e));

    // Fetch storage count
    api.listStorage()
      .then((res) => setStorageCount(Object.keys(res.items || {}).length))
      .catch((e) => console.warn('Storage fetch error', e));
  }, []);

  const formatUptime = (seconds) => {
    if (!seconds && seconds !== 0) return 'UNKNOWN';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    return `${hrs}h ${mins}m ${secs}s`;
  };

  const cpu = telemetry?.cpu || { percent: 0, cores: 8, frequency_mhz: 3200 };
  const mem = telemetry?.memory || { percent: 0, used_gb: 0, total_gb: 0 };
  const disk = telemetry?.disk || { percent: 0, used_gb: 0, total_gb: 0, free_gb: 0 };
  const os = telemetry?.os || { platform: 'Windows', hostname: 'LOCAL-NODE', uptime_seconds: 0 };
  const battery = telemetry?.battery || { percent: 100, charging: true };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-mono">
      {/* Executive System Status Banner */}
      <div className="p-4 rounded-lg bg-[#021320]/80 border border-cyan-500/40 backdrop-blur-md flex flex-wrap items-center justify-between gap-4 shadow-[0_0_30px_rgba(0,243,255,0.15)]">
        <div className="flex items-center gap-3">
          <span className="w-3 h-3 rounded-full bg-cyan-400 animate-ping" />
          <div>
            <div className="hud-orbitron text-sm font-bold text-cyan-200 tracking-[0.2em] text-glow">
              J.A.R.V.I.S. MK-VII // SYSTEM EXECUTIVE DASHBOARD
            </div>
            <div className="text-[11px] text-cyan-400/70 tracking-wider">
              PLATFORM: {os.platform} // HOST: {os.hostname} // UPTIME: {formatUptime(os.uptime_seconds)}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <StatusIndicator
            status={isWsConnected ? 'online' : 'error'}
            label={isWsConnected ? 'WEBSOCKET SYNCED' : 'DISCONNECTED'}
          />
          <StatusIndicator
            status="standby"
            label="BRAIN: BOUNDARY ONLY"
            details="NO AI"
          />
        </div>
      </div>

      {/* Grid: 4 Core Hardware Metric Gauges */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* CPU Gauge */}
        <HudCard
          title="CPU LOAD MATRIX"
          subtitle={`${cpu.cores} LOGICAL CORES`}
          badge={`${cpu.percent}%`}
          badgeVariant={cpu.percent > 85 ? 'red' : 'cyan'}
        >
          <MetricGauge
            label="PROCESSOR UTILIZATION"
            value={cpu.percent}
            subText={
              <>
                <span>CLOCK: {cpu.frequency_mhz} MHz</span>
                <span>ARCH: x86_64</span>
              </>
            }
          />
        </HudCard>

        {/* RAM Gauge */}
        <HudCard
          title="RAM ALLOCATION"
          subtitle={`${mem.used_gb} GB / ${mem.total_gb} GB`}
          badge={`${mem.percent}%`}
          badgeVariant={mem.percent > 85 ? 'red' : 'cyan'}
        >
          <MetricGauge
            label="PHYSICAL MEMORY"
            value={mem.percent}
            subText={
              <>
                <span>AVAILABLE: {Math.max(0, mem.total_gb - mem.used_gb).toFixed(1)} GB</span>
                <span>STATUS: STABLE</span>
              </>
            }
          />
        </HudCard>

        {/* Storage Gauge */}
        <HudCard
          title="STORAGE (SYSTEM C:)"
          subtitle={`${disk.used_gb} GB / ${disk.total_gb} GB`}
          badge={`${disk.percent}%`}
          badgeVariant={disk.percent > 90 ? 'red' : 'cyan'}
        >
          <MetricGauge
            label="PARTITION CAPACITY"
            value={disk.percent}
            subText={
              <>
                <span>FREE: {disk.free_gb} GB</span>
                <span>FS: NTFS</span>
              </>
            }
          />
        </HudCard>

        {/* Network & Power Status */}
        <HudCard
          title="POWER & NETWORK"
          subtitle="HOST HARDWARE ADAPTERS"
          badge={battery.charging ? 'AC POWER' : `${battery.percent}%`}
          badgeVariant="cyan"
        >
          <div className="space-y-2 text-xs">
            <div className="flex justify-between border-b border-cyan-500/20 pb-1">
              <span className="text-cyan-500/80">POWER CELL:</span>
              <span className="text-cyan-200 font-bold">{battery.percent}% {battery.charging ? '(CHARGING)' : ''}</span>
            </div>
            <div className="flex justify-between border-b border-cyan-500/20 pb-1">
              <span className="text-cyan-500/80">NET THROUGHPUT:</span>
              <span className="text-cyan-300">{telemetry?.network?.bytes_recv_mb || 0} MB RX / {telemetry?.network?.bytes_sent_mb || 0} MB TX</span>
            </div>
            <div className="flex justify-between border-b border-cyan-500/20 pb-1">
              <span className="text-cyan-500/80">ACTIVE PROCESSES:</span>
              <span className="text-cyan-200 font-bold">{telemetry?.processes?.total_count || 'SAMPLING...'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-cyan-500/80">LOCAL VAULT:</span>
              <span className="text-cyan-300 font-bold">{storageCount} KEYS PERSISTED</span>
            </div>
          </div>
        </HudCard>
      </div>

      {/* Grid 2: Application Subsystem Status & Voice Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Subsystem Health Matrix */}
        <HudCard
          title="SUBSYSTEM HEALTH STATUS"
          subtitle="MODULAR FASTAPI SERVICES ARCHITECTURE"
          badge="5 NODES"
        >
          <div className="space-y-2.5">
            <div className="flex items-center justify-between p-2 rounded bg-[#011422]/60 border border-cyan-500/20">
              <span className="text-cyan-300">FastAPI Core Kernel</span>
              <StatusIndicator status="online" label="ACTIVE (PORT 8000)" />
            </div>
            <div className="flex items-center justify-between p-2 rounded bg-[#011422]/60 border border-cyan-500/20">
              <span className="text-cyan-300">WebSocket Telemetry Bus</span>
              <StatusIndicator status={isWsConnected ? 'online' : 'error'} label={isWsConnected ? 'STREAMING (1 HZ)' : 'OFFLINE'} />
            </div>
            <div className="flex items-center justify-between p-2 rounded bg-[#011422]/60 border border-cyan-500/20">
              <span className="text-cyan-300">Windows Audio Engine (SAPI)</span>
              <StatusIndicator status="online" label="RECEPTIVE" />
            </div>
            <div className="flex items-center justify-between p-2 rounded bg-[#011422]/60 border border-cyan-500/20">
              <span className="text-cyan-300">SQLite Persistent Memory Vault</span>
              <StatusIndicator status="online" label="SYNCHRONIZED" />
            </div>
            <div className="flex items-center justify-between p-2 rounded bg-[#011422]/60 border border-cyan-500/20">
              <span className="text-cyan-300">Future Brain Integration Adapter</span>
              <StatusIndicator status="warning" label="BOUNDARY ONLY" details="NO AI ATTACHED" />
            </div>
          </div>
        </HudCard>

        {/* Voice Activity Monitor */}
        <HudCard
          title="VOICE ACTIVITY & SPEECH BUS"
          subtitle="WINDOWS SAPI & WEB SPEECH PIPELINE"
          badge={voiceStatus?.is_speaking ? 'TRANSMITTING' : 'LISTENING'}
          badgeVariant={voiceStatus?.is_speaking ? 'cyan' : 'gray'}
        >
          <div className="space-y-3">
            <div className="p-3 rounded bg-[#011422]/70 border border-cyan-500/30">
              <div className="text-[10px] text-cyan-500/70 mb-1">SYNTHESIS ENGINE STATUS:</div>
              <div className="text-cyan-200 font-bold">
                {voiceStatus?.engine || 'Windows SAPI 5.4 / Web Speech API'}
              </div>
            </div>

            <div className="p-3 rounded bg-[#011422]/70 border border-cyan-500/30">
              <div className="text-[10px] text-cyan-500/70 mb-1">LAST SPOKEN DIRECTIVE:</div>
              <div className="text-cyan-300 italic">
                {voiceStatus?.last_text ? `"${voiceStatus.last_text}"` : 'None yet. Voice bus is standing by.'}
              </div>
            </div>

            <div className="flex justify-between items-center text-xs pt-1">
              <span className="text-cyan-500/70">QUEUE DEPTH:</span>
              <span className="text-cyan-300 font-bold">{voiceStatus?.queue_size || 0} MESSAGES</span>
            </div>
          </div>
        </HudCard>

        {/* Quick Launch & Navigation Shortcuts */}
        <HudCard
          title="EXECUTIVE ACTION DOCK"
          subtitle="DIRECT APPLICATION SWITCHING"
          badge="QUICK JUMP"
        >
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              onClick={() => onNavigate('hud')}
              className="p-2.5 rounded bg-cyan-950/40 hover:bg-cyan-900/60 border border-cyan-500/40 hover:border-cyan-300 text-cyan-200 text-left transition-all cursor-pointer"
            >
              <div className="font-bold text-[11px] hud-orbitron">3D HOLOGRAPHIC HUD</div>
              <div className="text-[9px] text-cyan-500/70">Main Core View</div>
            </button>
            <button
              onClick={() => onNavigate('brain')}
              className="p-2.5 rounded bg-cyan-950/40 hover:bg-cyan-900/60 border border-cyan-500/40 hover:border-cyan-300 text-cyan-200 text-left transition-all cursor-pointer"
            >
              <div className="font-bold text-[11px] hud-orbitron">BRAIN STUDIO</div>
              <div className="text-[9px] text-amber-400">Boundary Scaffold</div>
            </button>
            <button
              onClick={() => onNavigate('memory')}
              className="p-2.5 rounded bg-cyan-950/40 hover:bg-cyan-900/60 border border-cyan-500/40 hover:border-cyan-300 text-cyan-200 text-left transition-all cursor-pointer"
            >
              <div className="font-bold text-[11px] hud-orbitron">MEMORY MANAGER</div>
              <div className="text-[9px] text-cyan-500/70">SQLite Storage Vault</div>
            </button>
            <button
              onClick={() => onNavigate('knowledge')}
              className="p-2.5 rounded bg-cyan-950/40 hover:bg-cyan-900/60 border border-cyan-500/40 hover:border-cyan-300 text-cyan-200 text-left transition-all cursor-pointer"
            >
              <div className="font-bold text-[11px] hud-orbitron">KNOWLEDGE MGR</div>
              <div className="text-[9px] text-cyan-500/70">Local Index Vault</div>
            </button>
            <button
              onClick={() => onNavigate('system')}
              className="p-2.5 rounded bg-cyan-950/40 hover:bg-cyan-900/60 border border-cyan-500/40 hover:border-cyan-300 text-cyan-200 text-left transition-all cursor-pointer"
            >
              <div className="font-bold text-[11px] hud-orbitron">SYSTEM MONITOR</div>
              <div className="text-[9px] text-cyan-500/70">Detailed Hardware</div>
            </button>
            <button
              onClick={() => onNavigate('commands')}
              className="p-2.5 rounded bg-cyan-950/40 hover:bg-cyan-900/60 border border-cyan-500/40 hover:border-cyan-300 text-cyan-200 text-left transition-all cursor-pointer"
            >
              <div className="font-bold text-[11px] hud-orbitron">COMMAND CENTER</div>
              <div className="text-[9px] text-cyan-500/70">Process Dispatcher</div>
            </button>
          </div>
        </HudCard>
      </div>

      {/* Recent Commands Audit Stream */}
      <HudCard
        title="RECENT SYSTEM COMMANDS AUDIT LOG"
        subtitle="VERIFIED SUBPROCESS DISPATCHES & EXECUTIONS"
        badge={`${commandHistory.length} ENTRIES`}
        action={
          <button
            onClick={() => onNavigate('commands')}
            className="text-[10px] text-cyan-400 hover:text-white uppercase tracking-wider underline cursor-pointer"
          >
            OPEN COMMAND CONSOLE →
          </button>
        }
      >
        {commandHistory.length === 0 ? (
          <EmptyState
            title="NO RECENT COMMANDS LOGGED"
            description="Windows subprocess audit stream is currently clear."
            icon="⚡"
            actionLabel="DISPATCH COMMAND"
            onAction={() => onNavigate('commands')}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-cyan-500/30 text-[10px] text-cyan-500/70 uppercase">
                  <th className="py-2 px-3">TIMESTAMP</th>
                  <th className="py-2 px-3">TARGET PROCESS</th>
                  <th className="py-2 px-3">STATUS</th>
                  <th className="py-2 px-3">PID</th>
                  <th className="py-2 px-3">MESSAGE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cyan-500/15">
                {commandHistory.map((cmd, idx) => (
                  <tr key={idx} className="hover:bg-cyan-950/20 transition-colors">
                    <td className="py-2 px-3 text-cyan-500/80 font-mono text-[11px]">
                      {new Date(cmd.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-2 px-3 font-bold text-cyan-200">
                      {cmd.name}
                    </td>
                    <td className="py-2 px-3">
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-cyan-950/60 border border-cyan-400/40 text-cyan-300">
                        {cmd.status}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-cyan-400/70 font-mono">
                      {cmd.pid || 'N/A'}
                    </td>
                    <td className="py-2 px-3 text-cyan-400/90 truncate max-w-xs">
                      {cmd.message}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </HudCard>
    </div>
  );
}
