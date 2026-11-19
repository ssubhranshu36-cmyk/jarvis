import React, { useState, useEffect } from 'react';
import HudCard from './common/HudCard';
import MetricGauge from './common/MetricGauge';
import StatusIndicator from './common/StatusIndicator';
import { api } from '../services/api';

export default function SystemMonitorView({ telemetry, nightMode }) {
  const [processes, setProcesses] = useState([]);
  const [networkInfo, setNetworkInfo] = useState(null);
  const [disksInfo, setDisksInfo] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchDetailedMetrics = async () => {
    setIsLoading(true);
    try {
      const [procsRes, netRes, disksRes] = await Promise.all([
        api.getProcesses(12).catch(() => ({ processes: [] })),
        api.getNetwork().catch(() => ({ network: {} })),
        api.getDisks().catch(() => ({ partitions: [] })),
      ]);
      setProcesses(procsRes.processes || []);
      setNetworkInfo(netRes.network || {});
      setDisksInfo(disksRes.partitions || []);
    } catch (e) {
      console.warn('Detailed metrics fetch note:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDetailedMetrics();
    const interval = setInterval(fetchDetailedMetrics, 3000);
    return () => clearInterval(interval);
  }, []);

  if (!telemetry) {
    return (
      <div className="p-8 text-center border border-dashed border-cyan-500/40 rounded-lg bg-cyan-950/20 font-mono">
        <StatusIndicator status="standby" label="AWAITING SYSTEM TELEMETRY BUS..." />
      </div>
    );
  }

  const formatUptime = (seconds) => {
    if (!seconds && seconds !== 0) return 'UNKNOWN';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    return `${hrs}h ${mins}m ${secs}s`;
  };

  const cpu = telemetry.cpu || { percent: 0, cores_logical: 8, cores_physical: 4, frequency_mhz: 3200, per_core: [] };
  const mem = telemetry.memory || { percent: 0, used_gb: 0, total_gb: 0, free_gb: 0, swap_percent: 0, swap_used_gb: 0, swap_total_gb: 0 };
  const battery = telemetry.battery || { percent: 100, charging: true };
  const os = telemetry.os || { system: 'Windows', release: '11', version: '', machine: 'x86_64', processor: '', hostname: 'LOCAL' };
  const diskIo = telemetry.disk?.io || { read_mb: 0, write_mb: 0, read_count: 0, write_count: 0 };
  const netIo = telemetry.network || { bytes_sent_mb: 0, bytes_recv_mb: 0, packets_sent: 0, packets_recv: 0, interfaces: [] };
  const partitions = disksInfo.length > 0 ? disksInfo : (telemetry.disk?.partitions || []);
  const perCore = cpu.per_core || [];

  return (
    <div className="space-y-6 pb-12 font-mono">
      {/* Header Banner */}
      <div className="p-4 rounded-lg bg-[#021320]/80 border border-cyan-500/40 backdrop-blur-md flex flex-wrap items-center justify-between gap-4 shadow-[0_0_25px_rgba(0,243,255,0.12)]">
        <div>
          <div className="hud-orbitron text-sm font-bold text-cyan-200 tracking-[0.2em] text-glow">
            GENUINE LOCAL SYSTEM HARDWARE TELEMETRY
          </div>
          <div className="text-[11px] text-cyan-400/70 tracking-wider">
            KERNEL HOST: {os.hostname} // OS: {os.system} {os.release} (BUILD {os.version}) // UPTIME: {formatUptime(telemetry.uptime_seconds)}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <StatusIndicator status="online" label="PSUTIL MONITOR ACTIVE" />
          <button
            onClick={fetchDetailedMetrics}
            className="px-2.5 py-1 text-[10px] hud-orbitron uppercase tracking-wider text-cyan-300 hover:text-white bg-cyan-950/40 hover:bg-cyan-900 border border-cyan-500/30 rounded transition-all cursor-pointer"
          >
            REFRESH ⟳
          </button>
        </div>
      </div>

      {/* Grid 1: CPU, Per-Core Breakdown, Memory & Swap */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* CPU Overall & Per-Core Grid */}
        <HudCard
          title="PROCESSOR LOAD & CORES"
          subtitle={`${cpu.cores_logical || cpu.cores} LOGICAL (${cpu.cores_physical || 4} PHYSICAL) CORES`}
          badge={`${cpu.percent}% LOAD`}
          badgeVariant={cpu.percent > 85 ? 'red' : 'cyan'}
          className="lg:col-span-2"
        >
          <div className="space-y-4">
            <MetricGauge
              label="TOTAL CPU UTILIZATION"
              value={cpu.percent}
              subText={
                <>
                  <span>CLOCK: {cpu.frequency_mhz} MHz</span>
                  <span>MAX: {cpu.frequency_max_mhz || cpu.frequency_mhz} MHz</span>
                  <span>ARCH: {os.machine}</span>
                </>
              }
            />

            {/* Per-Core Individual Bar Meters */}
            {perCore.length > 0 && (
              <div>
                <div className="text-[10px] text-cyan-500/80 mb-2 font-bold tracking-wider">
                  PER-CORE LOGICAL UTILIZATION MATRIX ({perCore.length} CORES):
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                  {perCore.map((coreLoad, idx) => (
                    <div
                      key={idx}
                      className="p-2 rounded bg-[#011422] border border-cyan-500/20 text-center space-y-1"
                    >
                      <div className="text-[9px] text-cyan-500/70">CORE #{idx}</div>
                      <div className="text-xs font-bold text-cyan-200">{coreLoad}%</div>
                      <div className="w-full h-1.5 bg-black/60 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            coreLoad > 85 ? 'bg-red-500' : coreLoad > 65 ? 'bg-amber-400' : 'bg-cyan-400'
                          }`}
                          style={{ width: `${Math.min(100, coreLoad)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </HudCard>

        {/* Physical RAM & Swap Memory */}
        <HudCard
          title="MEMORY & SWAP VAULT"
          subtitle="PHYSICAL RAM & VIRTUAL PAGEFILE"
          badge={`${mem.percent}% RAM`}
          badgeVariant={mem.percent > 85 ? 'red' : 'cyan'}
        >
          <div className="space-y-4">
            <MetricGauge
              label="PHYSICAL RAM"
              value={mem.percent}
              subText={
                <>
                  <span>USED: {mem.used_gb} GB</span>
                  <span>TOTAL: {mem.total_gb} GB</span>
                </>
              }
            />

            <MetricGauge
              label="PAGEFILE SWAP"
              value={mem.swap_percent || 0}
              subText={
                <>
                  <span>USED: {mem.swap_used_gb || 0} GB</span>
                  <span>TOTAL: {mem.swap_total_gb || 0} GB</span>
                </>
              }
            />

            <div className="pt-2 border-t border-cyan-500/20 text-[11px] space-y-1 text-cyan-400/80">
              <div className="flex justify-between">
                <span>AVAILABLE BUFFER:</span>
                <span className="text-cyan-200 font-bold">{mem.free_gb} GB</span>
              </div>
              <div className="flex justify-between">
                <span>POWER CELL:</span>
                <span className="text-cyan-200 font-bold">{battery.percent}% {battery.charging ? '[AC POWER]' : '[BATTERY]'}</span>
              </div>
            </div>
          </div>
        </HudCard>
      </div>

      {/* Grid 2: Storage Partitions & Disk I/O */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Multi-Drive Partitions */}
        <HudCard
          title="STORAGE PARTITIONS & DRIVES"
          subtitle="MOUNTED WINDOWS VOLUMES"
          badge={`${partitions.length} VOLUMES`}
          className="lg:col-span-2"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {partitions.map((part, idx) => (
              <div
                key={idx}
                className="p-3 rounded bg-[#011422]/80 border border-cyan-500/30 space-y-2"
              >
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-cyan-200">{part.device || part.mountpoint}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-950/60 border border-cyan-400/30 text-cyan-300">
                    {part.fstype || 'NTFS'}
                  </span>
                </div>
                <MetricGauge
                  label={`DRIVE ${part.mountpoint}`}
                  value={part.percent}
                  subText={
                    <>
                      <span>USED: {part.used_gb} GB</span>
                      <span>FREE: {part.free_gb} GB</span>
                      <span>TOTAL: {part.total_gb} GB</span>
                    </>
                  }
                />
              </div>
            ))}
          </div>
        </HudCard>

        {/* Disk I/O Counters */}
        <HudCard
          title="DISK I/O TELEMETRY"
          subtitle="READ & WRITE THROUGHPUT"
          badge="STORAGE BUS"
        >
          <div className="space-y-3 text-xs">
            <div className="p-2.5 rounded bg-[#011422]/70 border border-cyan-500/20 flex justify-between">
              <span className="text-cyan-500/80">TOTAL BYTES READ:</span>
              <span className="text-cyan-200 font-bold">{diskIo.read_mb} MB</span>
            </div>
            <div className="p-2.5 rounded bg-[#011422]/70 border border-cyan-500/20 flex justify-between">
              <span className="text-cyan-500/80">TOTAL BYTES WRITTEN:</span>
              <span className="text-cyan-200 font-bold">{diskIo.write_mb} MB</span>
            </div>
            <div className="p-2.5 rounded bg-[#011422]/70 border border-cyan-500/20 flex justify-between">
              <span className="text-cyan-500/80">READ TRANSACTIONS:</span>
              <span className="text-cyan-300 font-bold">{diskIo.read_count}</span>
            </div>
            <div className="p-2.5 rounded bg-[#011422]/70 border border-cyan-500/20 flex justify-between">
              <span className="text-cyan-500/80">WRITE TRANSACTIONS:</span>
              <span className="text-cyan-300 font-bold">{diskIo.write_count}</span>
            </div>
          </div>
        </HudCard>
      </div>

      {/* Grid 3: Network Interfaces & Top Active Processes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Network Adapters */}
        <HudCard
          title="NETWORK INTERFACES & I/O"
          subtitle="HOST TRAFFIC COUNTERS & ADAPTERS"
          badge="NETWORK BUS"
        >
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="p-2 rounded bg-[#011422] border border-cyan-500/20">
                <div className="text-[10px] text-cyan-500/70">BYTES SENT:</div>
                <div className="text-xs font-bold text-cyan-200">{netIo.bytes_sent_mb} MB</div>
              </div>
              <div className="p-2 rounded bg-[#011422] border border-cyan-500/20">
                <div className="text-[10px] text-cyan-500/70">BYTES RECV:</div>
                <div className="text-xs font-bold text-cyan-200">{netIo.bytes_recv_mb} MB</div>
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="text-[10px] text-cyan-500/80 font-bold">ACTIVE ADAPTERS:</div>
              {(netIo.interfaces || []).slice(0, 3).map((iface, idx) => (
                <div
                  key={idx}
                  className="p-2 rounded bg-[#011422]/60 border border-cyan-500/15 flex justify-between items-center text-[11px]"
                >
                  <div className="truncate max-w-[150px]">
                    <div className="text-cyan-200 font-bold truncate">{iface.name}</div>
                    <div className="text-[10px] text-cyan-500/70">{iface.ip}</div>
                  </div>
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-950/60 border border-cyan-500/30 text-cyan-300">
                    {iface.speed_mbps ? `${iface.speed_mbps} Mbps` : 'UP'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </HudCard>

        {/* Top Active Windows Processes */}
        <HudCard
          title="TOP RUNNING PROCESSES"
          subtitle="GENUINE LOCAL WINDOWS PROCESSES"
          badge={`${processes.length} SAMPLED`}
          className="lg:col-span-2"
        >
          {processes.length === 0 ? (
            <div className="p-6 text-center text-cyan-600">
              Querying active process table...
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[280px]">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-cyan-500/30 text-[10px] text-cyan-500/70 uppercase">
                    <th className="py-1.5 px-2">PID</th>
                    <th className="py-1.5 px-2">PROCESS NAME</th>
                    <th className="py-1.5 px-2">RAM %</th>
                    <th className="py-1.5 px-2">CPU %</th>
                    <th className="py-1.5 px-2">STATUS</th>
                    <th className="py-1.5 px-2">THREADS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cyan-500/15">
                  {processes.map((proc) => (
                    <tr key={proc.pid} className="hover:bg-cyan-950/20">
                      <td className="py-1.5 px-2 text-cyan-500/80 font-mono text-[11px]">
                        {proc.pid}
                      </td>
                      <td className="py-1.5 px-2 font-bold text-cyan-200 truncate max-w-[180px]">
                        {proc.name}
                      </td>
                      <td className="py-1.5 px-2 text-cyan-300 font-mono font-bold">
                        {proc.memory_percent}%
                      </td>
                      <td className="py-1.5 px-2 text-cyan-300 font-mono">
                        {proc.cpu_percent}%
                      </td>
                      <td className="py-1.5 px-2 text-[10px] text-cyan-400/80 uppercase">
                        {proc.status}
                      </td>
                      <td className="py-1.5 px-2 text-cyan-500/70 font-mono">
                        {proc.threads}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </HudCard>
      </div>
    </div>
  );
}
