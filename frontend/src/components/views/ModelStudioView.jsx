import React, { useState, useEffect } from 'react';

export default function ModelStudioView() {
  const [config, setConfig] = useState({
    model_name: 'JARVIS-Core-7B-v1',
    num_layers: 32,
    hidden_size: 4096,
    intermediate_size: 11008,
    vocab_size: 32000,
    num_attention_heads: 32,
    num_key_value_heads: 8,
    max_position_embeddings: 4096,
    hidden_act: 'silu',
  });

  const [paramSummary, setParamSummary] = useState(null);
  const [toast, setToast] = useState(null);

  const showNotification = (msg, type = 'info') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const calculateParams = async (cfg) => {
    try {
      const res = await fetch('/brain-api/model/calculate_params', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config: cfg }),
      });
      if (res.ok) {
        const data = await res.json();
        setParamSummary(data);
      }
    } catch (e) {
      console.warn(e);
    }
  };

  useEffect(() => {
    fetch('/brain-api/model/config')
      .then((r) => r.json())
      .then((data) => {
        if (data.config) setConfig(data.config);
        if (data.parameter_summary) setParamSummary(data.parameter_summary);
      })
      .catch(() => {
        calculateParams(config);
      });
  }, []);

  const handleInputChange = (field, val) => {
    const updated = { ...config, [field]: val };
    setConfig(updated);
    calculateParams(updated);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('/brain-api/model/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config }),
      });
      if (res.ok) {
        showNotification('Model architecture saved successfully', 'success');
      }
    } catch (e) {
      showNotification(`Save error: ${e.message}`, 'error');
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
            MODEL STUDIO
          </h1>
          <p className="text-xs text-slate-400 mt-1 font-sans">
            Configure Transformer architecture dimensions with real-time exact parameter counting.
          </p>
        </div>
        <button
          onClick={handleSave}
          className="px-4 py-2 rounded-lg bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-400/50 hover:border-cyan-300 text-xs font-orbitron font-semibold text-cyan-200 tracking-wider cursor-pointer shadow-[0_0_12px_rgba(0,240,255,0.2)]"
        >
          Save Architecture
        </button>
      </div>

      {/* Parameter Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-[#090e18]/85 backdrop-blur-xl border border-cyan-500/40 rounded-xl p-4 shadow-[0_0_25px_rgba(0,240,255,0.1)]">
          <div className="text-[10px] text-slate-400 uppercase tracking-wider">Calculated Parameters</div>
          <div className="text-2xl font-bold text-cyan-300 my-1 font-orbitron">
            {paramSummary?.total_params_formatted || '5.93B'}
          </div>
          <div className="text-[11px] text-slate-500">
            Exact: {(paramSummary?.total_parameters || 5933109248).toLocaleString()} weights
          </div>
        </div>

        <div className="bg-[#090e18]/85 backdrop-blur-xl border border-cyan-500/20 rounded-xl p-4 shadow-[0_10px_35px_rgba(0,0,0,0.6)]">
          <div className="text-[10px] text-slate-400 uppercase tracking-wider">Estimated Weight VRAM (BF16)</div>
          <div className="text-2xl font-bold text-white my-1 font-orbitron">
            {paramSummary?.memory_footprint_bf16_gb || '11.05'} GB
          </div>
          <div className="text-[11px] text-slate-500">Bytes per parameter: 2 (bfloat16)</div>
        </div>

        <div className="bg-[#090e18]/85 backdrop-blur-xl border border-cyan-500/20 rounded-xl p-4 shadow-[0_10px_35px_rgba(0,0,0,0.6)]">
          <div className="text-[10px] text-slate-400 uppercase tracking-wider">Training VRAM (AdamW)</div>
          <div className="text-2xl font-bold text-teal-300 my-1 font-orbitron">
            {paramSummary?.memory_footprint_training_gb || '88.4'} GB
          </div>
          <div className="text-[11px] text-slate-500">Includes Gradients + Optimizer States</div>
        </div>
      </div>

      {/* Grid: Form & Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Architecture Form */}
        <div className="bg-[#090e18]/85 backdrop-blur-xl border border-cyan-500/20 rounded-xl p-5 shadow-[0_10px_35px_rgba(0,0,0,0.6)]">
          <h3 className="font-orbitron text-xs font-bold text-white uppercase tracking-wider pb-2 border-b border-cyan-500/20 mb-4">
            Hyperparameters
          </h3>

          <div className="space-y-3 text-xs">
            <div>
              <label className="text-slate-400 block mb-1">Model Name</label>
              <input
                type="text"
                value={config.model_name}
                onChange={(e) => handleInputChange('model_name', e.target.value)}
                className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-400 block mb-1">Layers (L)</label>
                <input
                  type="number"
                  value={config.num_layers}
                  onChange={(e) => handleInputChange('num_layers', parseInt(e.target.value) || 32)}
                  className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Hidden Dim (d_model)</label>
                <input
                  type="number"
                  step="64"
                  value={config.hidden_size}
                  onChange={(e) => handleInputChange('hidden_size', parseInt(e.target.value) || 4096)}
                  className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-400 block mb-1">Intermediate (MLP)</label>
                <input
                  type="number"
                  step="64"
                  value={config.intermediate_size}
                  onChange={(e) => handleInputChange('intermediate_size', parseInt(e.target.value) || 11008)}
                  className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Vocab Size (V)</label>
                <input
                  type="number"
                  step="256"
                  value={config.vocab_size}
                  onChange={(e) => handleInputChange('vocab_size', parseInt(e.target.value) || 32000)}
                  className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-400 block mb-1">Attention Heads (Q)</label>
                <input
                  type="number"
                  value={config.num_attention_heads}
                  onChange={(e) => handleInputChange('num_attention_heads', parseInt(e.target.value) || 32)}
                  className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">KV Heads (GQA)</label>
                <input
                  type="number"
                  value={config.num_key_value_heads}
                  onChange={(e) => handleInputChange('num_key_value_heads', parseInt(e.target.value) || 8)}
                  className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-400 block mb-1">Context Length</label>
                <input
                  type="number"
                  value={config.max_position_embeddings}
                  onChange={(e) => handleInputChange('max_position_embeddings', parseInt(e.target.value) || 4096)}
                  className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Activation</label>
                <select
                  value={config.hidden_act}
                  onChange={(e) => handleInputChange('hidden_act', e.target.value)}
                  className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-white"
                >
                  <option value="silu">SiLU / SwiGLU</option>
                  <option value="gelu">GELU</option>
                  <option value="relu">ReLU</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Mathematics Breakdown */}
        <div className="bg-[#090e18]/85 backdrop-blur-xl border border-cyan-500/20 rounded-xl p-5 shadow-[0_10px_35px_rgba(0,0,0,0.6)]">
          <h3 className="font-orbitron text-xs font-bold text-white uppercase tracking-wider pb-2 border-b border-cyan-500/20 mb-4">
            Component Parameter Equations
          </h3>

          <div className="space-y-3 text-xs">
            <div className="p-2.5 rounded bg-[#060a12]/80 border border-cyan-500/10 flex justify-between items-center">
              <div>
                <div className="font-bold text-white">Token Embeddings</div>
                <div className="text-[10px] text-slate-500 font-mono">V × d_model</div>
              </div>
              <div className="font-bold text-cyan-300">
                {(paramSummary?.module_breakdown?.embedding_layer || 131072000).toLocaleString()}
              </div>
            </div>

            <div className="p-2.5 rounded bg-[#060a12]/80 border border-cyan-500/10 flex justify-between items-center">
              <div>
                <div className="font-bold text-white">Self-Attention Layers</div>
                <div className="text-[10px] text-slate-500 font-mono">L × (Q + 2·KV + Out)</div>
              </div>
              <div className="font-bold text-cyan-300">
                {(paramSummary?.module_breakdown?.attention_layers_total || 1073741824).toLocaleString()}
              </div>
            </div>

            <div className="p-2.5 rounded bg-[#060a12]/80 border border-cyan-500/10 flex justify-between items-center">
              <div>
                <div className="font-bold text-white">SwiGLU MLP Layers</div>
                <div className="text-[10px] text-slate-500 font-mono">L × 3 × (d_model × d_intermediate)</div>
              </div>
              <div className="font-bold text-cyan-300">
                {(paramSummary?.module_breakdown?.mlp_layers_total || 4328521728).toLocaleString()}
              </div>
            </div>

            <div className="p-2.5 rounded bg-[#060a12]/80 border border-cyan-500/10 flex justify-between items-center">
              <div>
                <div className="font-bold text-white">RMS Normalizations</div>
                <div className="text-[10px] text-slate-500 font-mono">2 × L × d_model + Final Norm</div>
              </div>
              <div className="font-bold text-cyan-300">
                {(paramSummary?.module_breakdown?.layer_norms_total || 266240).toLocaleString()}
              </div>
            </div>

            <div className="p-2.5 rounded bg-[#060a12]/80 border border-cyan-500/10 flex justify-between items-center">
              <div>
                <div className="font-bold text-white">Language Model Output Head</div>
                <div className="text-[10px] text-slate-500 font-mono">V × d_model (Unshared)</div>
              </div>
              <div className="font-bold text-cyan-300">
                {(paramSummary?.module_breakdown?.lm_head || 131072000).toLocaleString()}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
