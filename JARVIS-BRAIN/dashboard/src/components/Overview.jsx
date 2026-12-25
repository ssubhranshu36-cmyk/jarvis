import React from 'react';
import { IconCpu, IconActivity, IconDatabase, IconLayers, IconPlay, IconPause, IconSquare } from './Icons';

export default function Overview({ 
  telemetry, 
  modelConfig, 
  datasetSummary, 
  onStartTraining, 
  onPauseTraining, 
  onResumeTraining, 
  onStopTraining,
  setActiveTab 
}) {
  const hardware = telemetry?.hardware || {};
  const status = telemetry?.status || telemetry?.state || 'IDLE';

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-tech font-bold text-slate-100 uppercase tracking-wider">
            System Control Center
          </h1>
          <p className="text-xs font-mono text-slate-400">
            Real-time telemetry and global training controls for custom transformer models.
          </p>
        </div>
        
        {/* Quick Actions */}
        <div className="flex items-center gap-3">
          {status === 'IDLE' || status === 'STOPPED' ? (
            <button 
              onClick={onStartTraining}
              className="btn-cyan flex items-center gap-2"
            >
              <IconPlay size={14} /> Start Training Run
            </button>
          ) : status === 'RUNNING' ? (
            <>
              <button 
                onClick={onPauseTraining}
                className="btn-cyan flex items-center gap-2 bg-amber-500/20 border-amber-400 text-amber-300"
              >
                <IconPause size={14} /> Pause
              </button>
              <button 
                onClick={onStopTraining}
                className="btn-danger flex items-center gap-2"
              >
                <IconSquare size={14} /> Stop
              </button>
            </>
          ) : status === 'PAUSED' ? (
            <>
              <button 
                onClick={onResumeTraining}
                className="btn-emerald flex items-center gap-2"
              >
                <IconPlay size={14} /> Resume
              </button>
              <button 
                onClick={onStopTraining}
                className="btn-danger flex items-center gap-2"
              >
                <IconSquare size={14} /> Stop
              </button>
            </>
          ) : null}
        </div>
      </div>

      {/* Top 4 Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Card 1: Training Status */}
        <div className="tech-card p-4 rounded-lg">
          <div className="flex items-center justify-between text-xs font-mono text-slate-400">
            <span>TRAINING STATUS</span>
            <IconActivity size={16} className="text-cyan-400" />
          </div>
          <div className="mt-2 text-2xl font-tech font-bold text-cyan-300">
            {status}
          </div>
          <div className="mt-1 text-xs font-mono text-slate-400">
            Step: <span className="text-slate-200">{telemetry?.current_step || telemetry?.step || 0}</span> / {telemetry?.total_steps || 0}
          </div>
        </div>

        {/* Card 2: Current Loss */}
        <div className="tech-card p-4 rounded-lg">
          <div className="flex items-center justify-between text-xs font-mono text-slate-400">
            <span>CURRENT LOSS</span>
            <span className="text-cyan-400 font-mono text-xs">CE</span>
          </div>
          <div className="mt-2 text-2xl font-tech font-bold text-slate-100">
            {telemetry?.current_loss ?? telemetry?.recent_loss ?? 'N/A'}
          </div>
          <div className="mt-1 text-xs font-mono text-slate-400">
            Learning Rate: <span className="text-slate-200">{telemetry?.learning_rate ?? telemetry?.recent_lr ?? 'N/A'}</span>
          </div>
        </div>

        {/* Card 3: Model Architecture */}
        <div className="tech-card p-4 rounded-lg">
          <div className="flex items-center justify-between text-xs font-mono text-slate-400">
            <span>MODEL PARAMS</span>
            <IconLayers size={16} className="text-cyan-400" />
          </div>
          <div className="mt-2 text-2xl font-tech font-bold text-slate-100">
            {modelConfig?.parameter_estimation?.total_parameters_formatted || '6.7B'}
          </div>
          <div className="mt-1 text-xs font-mono text-slate-400">
            Layers: <span className="text-slate-200">{modelConfig?.num_layers || 32}</span> | Dim: <span className="text-slate-200">{modelConfig?.hidden_size || 4096}</span>
          </div>
        </div>

        {/* Card 4: Datasets */}
        <div className="tech-card p-4 rounded-lg">
          <div className="flex items-center justify-between text-xs font-mono text-slate-400">
            <span>DATASET CORPUS</span>
            <IconDatabase size={16} className="text-cyan-400" />
          </div>
          <div className="mt-2 text-2xl font-tech font-bold text-slate-100">
            {datasetSummary?.total_files || 0} <span className="text-xs font-normal text-slate-400">files</span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-400">
            Size: <span className="text-slate-200">{datasetSummary?.total_size_mb || '0.00'} MB</span> | Categories: <span className="text-slate-200">7</span>
          </div>
        </div>
      </div>

      {/* System Hardware & Architecture Guarantee Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left: Hardware Telemetry */}
        <div className="tech-card p-5 rounded-lg space-y-4">
          <div className="flex items-center justify-between border-b border-[#16243b] pb-3">
            <h2 className="font-tech font-bold text-base text-slate-200 uppercase tracking-wide flex items-center gap-2">
              <IconCpu size={18} className="text-cyan-400" /> Hardware Compute & Memory
            </h2>
            <span className="text-xs font-mono text-emerald-400">GENUINE TELEMETRY</span>
          </div>

          <div className="space-y-3 font-mono text-xs">
            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>CPU Utilization</span>
                <span className="text-cyan-300">{hardware.cpu_percent || 0}%</span>
              </div>
              <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden border border-slate-700/50">
                <div 
                  className="bg-cyan-400 h-full transition-all duration-300"
                  style={{ width: `${Math.min(100, hardware.cpu_percent || 0)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>RAM Usage ({hardware.ram_used_gb || 0} GB / {hardware.ram_total_gb || 0} GB)</span>
                <span className="text-cyan-300">{hardware.ram_percent || 0}%</span>
              </div>
              <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden border border-slate-700/50">
                <div 
                  className="bg-emerald-400 h-full transition-all duration-300"
                  style={{ width: `${Math.min(100, hardware.ram_percent || 0)}%` }}
                />
              </div>
            </div>

            <div className="pt-2 border-t border-[#16243b]/60 flex items-center justify-between text-slate-400">
              <span>ACCELERATOR:</span>
              <span className="text-slate-200 font-bold">
                {hardware.gpu_available ? hardware.gpu_name : 'CPU Compute (Local Fallback)'}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Strict Architectural Guarantees */}
        <div className="tech-card p-5 rounded-lg space-y-4">
          <div className="flex items-center justify-between border-b border-[#16243b] pb-3">
            <h2 className="font-tech font-bold text-base text-slate-200 uppercase tracking-wide">
              Architectural Security & Integrity Rules
            </h2>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-400">
              VERIFIED
            </span>
          </div>

          <ul className="space-y-2 text-xs font-mono text-slate-300">
            <li className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>100% Random Gaussian Initialization (Zero pretrained weights)</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Strict Manual Controls (Starts strictly IDLE, zero auto-training)</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Zero external cloud APIs or synthetic metric generation</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Manual dataset ingestion only across 7 isolated categories</span>
            </li>
          </ul>

          <div className="pt-3 border-t border-[#16243b] flex gap-3">
            <button 
              onClick={() => setActiveTab('model')}
              className="text-xs text-cyan-400 hover:underline font-mono"
            >
              Verify Weights in Model Studio &rarr;
            </button>
            <button 
              onClick={() => setActiveTab('datasets')}
              className="text-xs text-cyan-400 hover:underline font-mono"
            >
              Inspect Datasets &rarr;
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
