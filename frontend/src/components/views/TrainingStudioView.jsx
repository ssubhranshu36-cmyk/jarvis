import React, { useState, useEffect } from 'react';

export default function TrainingStudioView() {
  const [status, setStatus] = useState({
    state: 'IDLE',
    current_run_id: null,
    current_step: 0,
    total_steps: 100000,
    elapsed_seconds: 0,
    hardware: { cpu_percent: 12, ram_used_gb: 5.8, ram_total_gb: 16.0 },
  });

  const [config, setConfig] = useState({
    batch_size: 4,
    gradient_accumulation_steps: 8,
    learning_rate: 0.0003,
    optimizer: 'adamw',
    precision: 'bf16',
    max_steps: 100000,
    warmup_steps: 2000,
    save_steps: 1000,
  });

  const [logs, setLogs] = useState(['[TRAINING ENGINE] Ready. No execution running. Standing by.']);
  const [toast, setToast] = useState(null);

  const showNotification = (msg, type = 'info') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadStatus = async () => {
    try {
      const res = await fetch('/brain-api/training/status').catch(() => null);
      if (res && res.ok) {
        const data = await res.json();
        setStatus(data);
      }
    } catch (e) {
      console.warn(e);
    }
  };

  const loadLogs = async () => {
    try {
      const res = await fetch('/brain-api/training/logs?limit=40').catch(() => null);
      if (res && res.ok) {
        const data = await res.json();
        if (data.logs && data.logs.length > 0) setLogs(data.logs);
      }
    } catch (e) {
      console.warn(e);
    }
  };

  useEffect(() => {
    loadStatus();
    loadLogs();
    const timer = setInterval(() => {
      loadStatus();
      loadLogs();
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  const handleStart = async () => {
    try {
      const res = await fetch('/brain-api/training/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config }),
      });
      if (res.ok) {
        const data = await res.json();
        showNotification(data.message, 'success');
        loadStatus();
        loadLogs();
      }
    } catch (e) {
      showNotification(`Start error: ${e.message}`, 'error');
    }
  };

  const handlePause = async () => {
    try {
      const res = await fetch('/brain-api/training/pause', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        showNotification(data.message, 'warn');
        loadStatus();
      }
    } catch (e) {
      showNotification(`Pause error: ${e.message}`, 'error');
    }
  };

  const handleResume = async () => {
    try {
      const res = await fetch('/brain-api/training/resume', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        showNotification(data.message, 'success');
        loadStatus();
      }
    } catch (e) {
      showNotification(`Resume error: ${e.message}`, 'error');
    }
  };

  const handleStop = async () => {
    if (!window.confirm('Stop the active training run?')) return;
    try {
      const res = await fetch('/brain-api/training/stop', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        showNotification(data.message, 'warn');
        loadStatus();
        loadLogs();
      }
    } catch (e) {
      showNotification(`Stop error: ${e.message}`, 'error');
    }
  };

  return (
    <div className="w-full h-full flex flex-col p-6 overflow-y-auto font-mono select-none text-slate-200">
      {toast && (
        <div className="fixed top-4 right-8 z-50 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-950/90 text-emerald-300 border border-emerald-500/40 shadow-lg backdrop-blur-md">
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-cyan-500/20 mb-6">
        <div>
          <h1 className="font-orbitron text-xl font-bold text-white tracking-widest text-glow">
            TRAINING STUDIO
          </h1>
          <p className="text-xs text-slate-400 mt-1 font-sans">
            Manual training lifecycle control, hyperparameter tuning, and real-time execution monitoring.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400">ENGINE:</span>
          <span className={`px-2.5 py-1 rounded text-xs font-bold font-orbitron tracking-wider ${
            status.state === 'RUNNING' ? 'bg-emerald-950/90 text-emerald-300 border border-emerald-500/50 shadow-[0_0_12px_#10b981]' :
            status.state === 'PAUSED' ? 'bg-amber-950/90 text-amber-300 border border-amber-500/50' :
            status.state === 'STOPPED' ? 'bg-rose-950/90 text-rose-300 border border-rose-500/50' :
            'bg-[#080d16] text-slate-400 border border-cyan-500/20'
          }`}>
            {status.state}
          </span>
        </div>
      </div>

      {/* Manual Lifecycle Control Banner */}
      <div className="bg-[#090e18]/85 backdrop-blur-xl border border-cyan-500/30 rounded-xl p-4 shadow-[0_10px_35px_rgba(0,0,0,0.6)] mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <button
            onClick={handleStart}
            disabled={status.state === 'RUNNING'}
            className="px-4 py-2 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-500/50 text-emerald-300 font-orbitron font-semibold text-xs tracking-wider disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer shadow-[0_0_12px_rgba(16,185,129,0.2)]"
          >
            ▶ Start Training
          </button>
          <button
            onClick={handlePause}
            disabled={status.state !== 'RUNNING'}
            className="px-3.5 py-2 rounded-lg bg-amber-950/60 hover:bg-amber-900/60 border border-amber-500/50 text-amber-300 font-orbitron font-semibold text-xs tracking-wider disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
          >
            ⏸ Pause
          </button>
          <button
            onClick={handleResume}
            disabled={status.state !== 'PAUSED'}
            className="px-3.5 py-2 rounded-lg bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-400/50 text-cyan-300 font-orbitron font-semibold text-xs tracking-wider disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
          >
            ▶ Resume
          </button>
          <button
            onClick={handleStop}
            disabled={status.state !== 'RUNNING' && status.state !== 'PAUSED'}
            className="px-3.5 py-2 rounded-lg bg-rose-950/60 hover:bg-rose-900/60 border border-rose-500/50 text-rose-300 font-orbitron font-semibold text-xs tracking-wider disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
          >
            ⏹ Stop
          </button>
        </div>

        <div className="flex items-center gap-6 text-xs text-slate-400">
          <div>
            <span className="text-[10px] text-slate-500 block uppercase">Active Run</span>
            <span className="text-white font-mono">{status.current_run_id || 'None (IDLE)'}</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 block uppercase">Step Progress</span>
            <span className="text-cyan-300 font-bold font-mono">
              {status.current_step.toLocaleString()} / {status.total_steps.toLocaleString()}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 block uppercase">Elapsed Time</span>
            <span className="text-white font-mono">{status.elapsed_seconds}s</span>
          </div>
        </div>
      </div>

      {/* Grid: Hyperparameters & Console Logs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Hyperparameters Form */}
        <div className="bg-[#090e18]/85 backdrop-blur-xl border border-cyan-500/20 rounded-xl p-5 shadow-[0_10px_35px_rgba(0,0,0,0.6)]">
          <h3 className="font-orbitron text-xs font-bold text-white uppercase tracking-wider pb-2 border-b border-cyan-500/20 mb-4">
            Training Parameters
          </h3>

          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-400 block mb-1">Batch Size (Per Device)</label>
                <input
                  type="number"
                  value={config.batch_size}
                  onChange={(e) => setConfig({ ...config, batch_size: parseInt(e.target.value) || 4 })}
                  className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Gradient Accumulation</label>
                <input
                  type="number"
                  value={config.gradient_accumulation_steps}
                  onChange={(e) => setConfig({ ...config, gradient_accumulation_steps: parseInt(e.target.value) || 8 })}
                  className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-400 block mb-1">Learning Rate</label>
                <input
                  type="text"
                  value={config.learning_rate}
                  onChange={(e) => setConfig({ ...config, learning_rate: parseFloat(e.target.value) || 0.0003 })}
                  className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Optimizer</label>
                <select
                  value={config.optimizer}
                  onChange={(e) => setConfig({ ...config, optimizer: e.target.value })}
                  className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-white"
                >
                  <option value="adamw">AdamW</option>
                  <option value="adam">Adam</option>
                  <option value="sgd">SGD</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-400 block mb-1">Precision</label>
                <select
                  value={config.precision}
                  onChange={(e) => setConfig({ ...config, precision: e.target.value })}
                  className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-white"
                >
                  <option value="bf16">bfloat16</option>
                  <option value="fp16">float16</option>
                  <option value="fp32">float32</option>
                </select>
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Max Steps</label>
                <input
                  type="number"
                  value={config.max_steps}
                  onChange={(e) => setConfig({ ...config, max_steps: parseInt(e.target.value) || 100000 })}
                  className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-white"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Real-Time Console Viewer */}
        <div className="bg-[#090e18]/85 backdrop-blur-xl border border-cyan-500/20 rounded-xl p-5 shadow-[0_10px_35px_rgba(0,0,0,0.6)] flex flex-col">
          <div className="flex justify-between items-center pb-2 border-b border-cyan-500/20 mb-3">
            <h3 className="font-orbitron text-xs font-bold text-white uppercase tracking-wider">
              Training Console Logs
            </h3>
            <span className="text-[10px] text-slate-500">{logs.length} Lines</span>
          </div>

          <div className="flex-1 bg-[#05080e] border border-cyan-500/20 rounded p-3 text-[11px] text-slate-300 font-mono overflow-y-auto max-h-64 space-y-1">
            {logs.map((line, idx) => (
              <div key={idx} className="text-slate-300 font-mono leading-relaxed">
                {line}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
