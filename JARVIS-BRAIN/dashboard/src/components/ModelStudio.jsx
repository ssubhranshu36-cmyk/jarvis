import React, { useState, useEffect } from 'react';
import { IconLayers, IconCheckCircle, IconSave, IconRefresh } from './Icons';

export default function ModelStudio() {
  const [modelConfig, setModelConfig] = useState({
    vocab_size: 32000,
    hidden_size: 4096,
    num_layers: 32,
    num_attention_heads: 32,
    num_key_value_heads: 8,
    intermediate_size: 11008,
    max_position_embeddings: 4096,
    rms_norm_eps: 1e-6,
    rope_theta: 10000.0,
    tie_word_embeddings: false
  });

  const [paramEstimation, setParamEstimation] = useState(null);
  const [verificationResult, setVerificationResult] = useState(null);
  const [saveStatus, setSaveStatus] = useState('');

  const fetchModelConfig = async () => {
    try {
      const res = await fetch('/api/model/architecture');
      const data = await res.json();
      if (data.config) {
        setModelConfig(data.config);
      }
      if (data.parameter_estimation) {
        setParamEstimation(data.parameter_estimation);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchModelConfig();
  }, []);

  const handleChange = (key, value) => {
    const updated = { ...modelConfig, [key]: value };
    setModelConfig(updated);
    // Dynamic recalculation
    recalculateParams(updated);
  };

  const recalculateParams = async (cfg) => {
    try {
      const res = await fetch('/api/model/estimate_parameters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cfg)
      });
      const data = await res.json();
      setParamEstimation(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveConfig = async () => {
    try {
      setSaveStatus('Saving architectural configuration...');
      const res = await fetch('/api/model/architecture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(modelConfig)
      });
      const data = await res.json();
      if (res.ok) {
        setSaveStatus('Architecture saved successfully.');
        setParamEstimation(data.parameter_estimation);
      } else {
        setSaveStatus(`Error: ${data.detail || 'Save failed'}`);
      }
    } catch (err) {
      setSaveStatus(`Error: ${err.message}`);
    }
  };

  const handleVerifyWeights = async () => {
    try {
      setVerificationResult({ loading: true });
      const res = await fetch('/api/model/verify_weights');
      const data = await res.json();
      setVerificationResult(data);
    } catch (err) {
      setVerificationResult({ error: err.message });
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-tech font-bold text-slate-100 uppercase tracking-wider">
            Model Architecture Studio
          </h1>
          <p className="text-xs font-mono text-slate-400">
            Design decoder-only transformers with RMSNorm, RoPE, SwiGLU, and Grouped-Query Attention (GQA).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleVerifyWeights} className="btn-emerald text-xs flex items-center gap-1.5">
            <IconCheckCircle size={14} /> Verify Random Weights
          </button>
          <button onClick={handleSaveConfig} className="btn-cyan text-xs flex items-center gap-1.5">
            <IconSave size={14} /> Save Architecture
          </button>
        </div>
      </div>

      {saveStatus && (
        <div className="p-3 bg-cyan-950/40 border border-cyan-800 rounded font-mono text-xs text-cyan-300">
          {saveStatus}
        </div>
      )}

      {/* Weight Initialization Guarantee Alert */}
      {verificationResult && (
        <div className={`p-4 rounded-lg border font-mono text-xs ${
          verificationResult.verified_random 
            ? 'bg-emerald-950/40 border-emerald-500 text-emerald-200'
            : 'bg-rose-950/40 border-rose-500 text-rose-200'
        }`}>
          <div className="font-bold flex items-center gap-2 text-sm mb-1">
            <IconCheckCircle size={16} /> {verificationResult.zero_pretrained_guarantee || 'Weight Verification Report'}
          </div>
          <div>Pretrained Foundation Weights Detected: <span className="font-bold">{verificationResult.pretrained_weights_detected ? 'YES (VIOLATION)' : 'ZERO (100% Random)'}</span></div>
          <div>Average Weight Mean: {verificationResult.average_mean} | Average Weight Std: {verificationResult.average_std}</div>
          <div className="text-[11px] text-slate-400 mt-1">{verificationResult.message}</div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Architectural Parameter Form */}
        <div className="lg:col-span-2 tech-card p-5 rounded-lg space-y-4">
          <h2 className="text-sm font-tech font-bold text-slate-200 uppercase flex items-center gap-2 border-b border-[#16243b] pb-2">
            <IconLayers size={16} className="text-cyan-400" /> Layer & Tensor Dimensions
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
            <div>
              <label className="text-slate-400 block mb-1">Hidden Size (d_model)</label>
              <input
                type="number"
                value={modelConfig.hidden_size}
                onChange={(e) => handleChange('hidden_size', parseInt(e.target.value))}
                className="tech-input w-full"
              />
            </div>

            <div>
              <label className="text-slate-400 block mb-1">Number of Hidden Layers</label>
              <input
                type="number"
                value={modelConfig.num_layers}
                onChange={(e) => handleChange('num_layers', parseInt(e.target.value))}
                className="tech-input w-full"
              />
            </div>

            <div>
              <label className="text-slate-400 block mb-1">Attention Heads (Query)</label>
              <input
                type="number"
                value={modelConfig.num_attention_heads}
                onChange={(e) => handleChange('num_attention_heads', parseInt(e.target.value))}
                className="tech-input w-full"
              />
            </div>

            <div>
              <label className="text-slate-400 block mb-1">Key-Value Heads (GQA)</label>
              <input
                type="number"
                value={modelConfig.num_key_value_heads}
                onChange={(e) => handleChange('num_key_value_heads', parseInt(e.target.value))}
                className="tech-input w-full"
              />
            </div>

            <div>
              <label className="text-slate-400 block mb-1">Intermediate Size (SwiGLU)</label>
              <input
                type="number"
                value={modelConfig.intermediate_size}
                onChange={(e) => handleChange('intermediate_size', parseInt(e.target.value))}
                className="tech-input w-full"
              />
            </div>

            <div>
              <label className="text-slate-400 block mb-1">Context Length (Max Pos)</label>
              <input
                type="number"
                value={modelConfig.max_position_embeddings}
                onChange={(e) => handleChange('max_position_embeddings', parseInt(e.target.value))}
                className="tech-input w-full"
              />
            </div>

            <div>
              <label className="text-slate-400 block mb-1">Vocabulary Size</label>
              <input
                type="number"
                value={modelConfig.vocab_size}
                onChange={(e) => handleChange('vocab_size', parseInt(e.target.value))}
                className="tech-input w-full"
              />
            </div>

            <div>
              <label className="text-slate-400 block mb-1">RoPE Base Theta</label>
              <input
                type="number"
                value={modelConfig.rope_theta}
                onChange={(e) => handleChange('rope_theta', parseFloat(e.target.value))}
                className="tech-input w-full"
              />
            </div>
          </div>
        </div>

        {/* Right Col: Mathematical Parameter Estimator */}
        <div className="tech-card p-5 rounded-lg space-y-4">
          <h2 className="text-sm font-tech font-bold text-slate-200 uppercase flex items-center justify-between border-b border-[#16243b] pb-2">
            <span>Parameter Breakdown</span>
            <span className="text-xs font-mono text-cyan-400">MATHEMATICAL CALC</span>
          </h2>

          <div className="space-y-3 font-mono text-xs">
            <div className="p-3 bg-[#05080f] border border-[#16243b] rounded">
              <div className="text-slate-400 text-[11px]">TOTAL PARAMETERS</div>
              <div className="text-2xl font-tech font-bold text-cyan-300">
                {paramEstimation?.total_parameters_formatted || '6.74B'}
              </div>
              <div className="text-[10px] text-slate-500">
                {paramEstimation?.total_parameters?.toLocaleString() || 6738415616} exact weights
              </div>
            </div>

            <div className="space-y-2 text-slate-300">
              <div className="flex justify-between">
                <span>Non-Embedding:</span>
                <span className="text-slate-100">{paramEstimation?.non_embedding_parameters?.toLocaleString() || 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span>Attention per Layer:</span>
                <span className="text-slate-100">{paramEstimation?.layer_attention_params?.toLocaleString() || 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span>SwiGLU MLP per Layer:</span>
                <span className="text-slate-100">{paramEstimation?.layer_mlp_params?.toLocaleString() || 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span>Estimated FP16 Weight Size:</span>
                <span className="text-slate-100">{paramEstimation?.memory_footprint?.fp16_weights_gb || 'N/A'} GB</span>
              </div>
              <div className="flex justify-between border-t border-[#16243b] pt-2 font-bold text-cyan-400">
                <span>Training VRAM Required:</span>
                <span>{paramEstimation?.memory_footprint?.training_vram_gb || 'N/A'} GB</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
