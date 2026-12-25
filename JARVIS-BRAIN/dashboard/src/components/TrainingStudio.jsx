import React, { useState, useEffect } from 'react';
import { IconPlay, IconPause, IconSquare, IconActivity } from './Icons';

export default function TrainingStudio({ 
  telemetry, 
  onStartTraining, 
  onPauseTraining, 
  onResumeTraining, 
  onStopTraining 
}) {
  const [trainingConfig, setTrainingConfig] = useState({
    learning_rate: 0.0003,
    batch_size: 4,
    gradient_accumulation_steps: 8,
    max_steps: 10000,
    warmup_steps: 500,
    weight_decay: 0.1,
    epochs: 3
  });

  const [datasets, setDatasets] = useState([]);
  const [selectedDataset, setSelectedDataset] = useState('');
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    fetch('/api/datasets?category=pretraining')
      .then(res => res.json())
      .then(data => {
        setDatasets(data.files || []);
        if (data.files && data.files.length > 0) {
          setSelectedDataset(data.files[0].name);
        }
      })
      .catch(console.error);

    fetch('/api/logs')
      .then(res => res.json())
      .then(data => setLogs(data.logs || []))
      .catch(console.error);
  }, []);

  const status = telemetry?.status || telemetry?.state || 'IDLE';
  const history = telemetry?.loss_history || [];

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-tech font-bold text-slate-100 uppercase tracking-wider">
            Training Studio & Telemetry
          </h1>
          <p className="text-xs font-mono text-slate-400">
            Manual training loop execution, PyTorch AdamW optimization, and real-time loss tracking.
          </p>
        </div>

        {/* Manual Control Buttons */}
        <div className="flex items-center gap-3">
          {status === 'IDLE' || status === 'STOPPED' ? (
            <button 
              onClick={() => onStartTraining(trainingConfig)}
              className="btn-cyan flex items-center gap-2"
            >
              <IconPlay size={14} /> Start Training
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

      {/* Real-Time Telemetry Counters */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="tech-card p-3 rounded">
          <div className="text-[10px] font-mono text-slate-400">STEP</div>
          <div className="text-xl font-tech font-bold text-cyan-300">
            {telemetry?.current_step || telemetry?.step || 0} / {telemetry?.total_steps || trainingConfig.max_steps}
          </div>
        </div>

        <div className="tech-card p-3 rounded">
          <div className="text-[10px] font-mono text-slate-400">EPOCH</div>
          <div className="text-xl font-tech font-bold text-slate-100">
            {telemetry?.current_epoch || telemetry?.epoch || 0} / {telemetry?.total_epochs || trainingConfig.epochs}
          </div>
        </div>

        <div className="tech-card p-3 rounded">
          <div className="text-[10px] font-mono text-slate-400">CURRENT LOSS</div>
          <div className="text-xl font-tech font-bold text-cyan-400">
            {telemetry?.current_loss ?? telemetry?.recent_loss ?? 'N/A'}
          </div>
        </div>

        <div className="tech-card p-3 rounded">
          <div className="text-[10px] font-mono text-slate-400">LEARNING RATE</div>
          <div className="text-xl font-tech font-bold text-slate-100">
            {telemetry?.learning_rate ?? telemetry?.recent_lr ?? 'N/A'}
          </div>
        </div>

        <div className="tech-card p-3 rounded">
          <div className="text-[10px] font-mono text-slate-400">ELAPSED TIME</div>
          <div className="text-xl font-tech font-bold text-slate-100">
            {telemetry?.elapsed_seconds ? `${telemetry.elapsed_seconds}s` : '0.0s'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Col: Hyperparameter Form */}
        <div className="tech-card p-5 rounded-lg space-y-4">
          <h2 className="text-sm font-tech font-bold text-slate-200 uppercase flex items-center gap-2 border-b border-[#16243b] pb-2">
            <IconActivity size={16} className="text-cyan-400" /> Optimization Parameters
          </h2>

          <div className="space-y-3 font-mono text-xs">
            <div>
              <label className="text-slate-400 block mb-1">Learning Rate (AdamW)</label>
              <input
                type="number"
                step="0.00001"
                value={trainingConfig.learning_rate}
                onChange={(e) => setTrainingConfig({ ...trainingConfig, learning_rate: parseFloat(e.target.value) })}
                className="tech-input w-full"
              />
            </div>

            <div>
              <label className="text-slate-400 block mb-1">Micro Batch Size</label>
              <input
                type="number"
                value={trainingConfig.batch_size}
                onChange={(e) => setTrainingConfig({ ...trainingConfig, batch_size: parseInt(e.target.value) })}
                className="tech-input w-full"
              />
            </div>

            <div>
              <label className="text-slate-400 block mb-1">Gradient Accumulation Steps</label>
              <input
                type="number"
                value={trainingConfig.gradient_accumulation_steps}
                onChange={(e) => setTrainingConfig({ ...trainingConfig, gradient_accumulation_steps: parseInt(e.target.value) })}
                className="tech-input w-full"
              />
            </div>

            <div>
              <label className="text-slate-400 block mb-1">Max Training Steps</label>
              <input
                type="number"
                value={trainingConfig.max_steps}
                onChange={(e) => setTrainingConfig({ ...trainingConfig, max_steps: parseInt(e.target.value) })}
                className="tech-input w-full"
              />
            </div>

            <div>
              <label className="text-slate-400 block mb-1">Warmup Steps</label>
              <input
                type="number"
                value={trainingConfig.warmup_steps}
                onChange={(e) => setTrainingConfig({ ...trainingConfig, warmup_steps: parseInt(e.target.value) })}
                className="tech-input w-full"
              />
            </div>

            <div>
              <label className="text-slate-400 block mb-1">Weight Decay</label>
              <input
                type="number"
                step="0.01"
                value={trainingConfig.weight_decay}
                onChange={(e) => setTrainingConfig({ ...trainingConfig, weight_decay: parseFloat(e.target.value) })}
                className="tech-input w-full"
              />
            </div>
          </div>
        </div>

        {/* Right 2 Cols: Real-Time Loss Graph & Terminal Log Stream */}
        <div className="lg:col-span-2 space-y-4">
          {/* Loss Graph Card */}
          <div className="tech-card p-4 rounded-lg space-y-3">
            <div className="flex items-center justify-between border-b border-[#16243b] pb-2">
              <h3 className="text-sm font-tech font-bold text-slate-200 uppercase">
                Real-Time Training Loss Curve
              </h3>
              <span className="text-xs font-mono text-cyan-400">
                {history.length} data points recorded
              </span>
            </div>

            {history.length === 0 ? (
              <div className="h-44 flex items-center justify-center border border-dashed border-[#16243b] rounded text-xs font-mono text-slate-500">
                Training idle. Start a training run to generate authentic real-time loss metrics.
              </div>
            ) : (
              <div className="h-44 flex items-end gap-1 border-b border-l border-[#16243b] p-2 bg-[#05080f] overflow-x-auto">
                {history.slice(-40).map((pt, idx) => {
                  const maxLoss = Math.max(...history.map(p => p.loss || 1), 5);
                  const heightPercent = Math.min(100, Math.max(5, (pt.loss / maxLoss) * 100));
                  return (
                    <div 
                      key={idx} 
                      className="w-4 bg-cyan-400/80 hover:bg-cyan-300 transition-all rounded-t flex-shrink-0"
                      style={{ height: `${heightPercent}%` }}
                      title={`Step ${pt.step}: Loss ${pt.loss}`}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {/* Terminal Log Stream */}
          <div className="tech-card p-4 rounded-lg space-y-2">
            <h3 className="text-sm font-tech font-bold text-slate-200 uppercase flex items-center justify-between border-b border-[#16243b] pb-2">
              <span>Terminal Log Stream</span>
              <span className="text-[10px] font-mono text-emerald-400">STREAMING</span>
            </h3>

            <div className="bg-[#04060b] border border-[#16243b] rounded p-3 text-xs font-mono max-h-52 overflow-y-auto space-y-1">
              {logs.length === 0 ? (
                <div className="text-slate-600">No session logs available.</div>
              ) : (
                logs.map((line, idx) => (
                  <div key={idx} className="text-slate-300 whitespace-pre-wrap">{line}</div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
