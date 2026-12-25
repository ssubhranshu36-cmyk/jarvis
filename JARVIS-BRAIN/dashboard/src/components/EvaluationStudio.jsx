import React, { useState, useEffect } from 'react';
import { IconShield, IconPlay } from './Icons';

export default function EvaluationStudio() {
  const [checkpoints, setCheckpoints] = useState([]);
  const [selectedCheckpoint, setSelectedCheckpoint] = useState('');
  const [evalDatasets, setEvalDatasets] = useState([]);
  const [selectedDataset, setSelectedDataset] = useState('');
  const [evalResult, setEvalResult] = useState(null);
  const [evalLoading, setEvalLoading] = useState(false);

  // Generation test states
  const [prompt, setPrompt] = useState('JARVIS system status:');
  const [temperature, setTemperature] = useState(0.7);
  const [topK, setTopK] = useState(50);
  const [maxTokens, setMaxTokens] = useState(64);
  const [generatedText, setGeneratedText] = useState('');
  const [genLoading, setGenLoading] = useState(false);

  useEffect(() => {
    fetch('/api/checkpoints')
      .then(res => res.json())
      .then(data => {
        setCheckpoints(data.checkpoints || []);
        if (data.checkpoints && data.checkpoints.length > 0) {
          setSelectedCheckpoint(data.checkpoints[0].name);
        }
      })
      .catch(console.error);

    fetch('/api/datasets?category=evaluation')
      .then(res => res.json())
      .then(data => {
        setEvalDatasets(data.files || []);
        if (data.files && data.files.length > 0) {
          setSelectedDataset(data.files[0].name);
        }
      })
      .catch(console.error);
  }, []);

  const handleRunEvaluation = async () => {
    if (!selectedCheckpoint || !selectedDataset) {
      alert('Please select both a checkpoint and an evaluation dataset.');
      return;
    }

    try {
      setEvalLoading(true);
      const res = await fetch('/api/evaluation/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          checkpoint_name: selectedCheckpoint,
          dataset_category: 'evaluation',
          dataset_filename: selectedDataset
        })
      });
      const data = await res.json();
      setEvalResult(data);
    } catch (err) {
      console.error(err);
    } finally {
      setEvalLoading(false);
    }
  };

  const handleGenerateSample = async () => {
    try {
      setGenLoading(true);
      const res = await fetch('/api/evaluation/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          checkpoint_name: selectedCheckpoint || undefined,
          prompt,
          max_tokens: parseInt(maxTokens),
          temperature: parseFloat(temperature),
          top_k: parseInt(topK)
        })
      });
      const data = await res.json();
      setGeneratedText(data.generated_text || data.text || '');
    } catch (err) {
      console.error(err);
    } finally {
      setGenLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-tech font-bold text-slate-100 uppercase tracking-wider">
            Evaluation Studio
          </h1>
          <p className="text-xs font-mono text-slate-400">
            Empirical validation on held-out benchmarks. Authentic perplexity exp(loss) and sampling.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Benchmark Metrics Evaluator */}
        <div className="tech-card p-5 rounded-lg space-y-4">
          <h2 className="text-sm font-tech font-bold text-slate-200 uppercase flex items-center gap-2 border-b border-[#16243b] pb-2">
            <IconShield size={16} className="text-cyan-400" /> Benchmark Evaluation Runner
          </h2>

          <div className="space-y-3 font-mono text-xs">
            <div>
              <label className="text-slate-400 block mb-1">Select Checkpoint</label>
              <select
                value={selectedCheckpoint}
                onChange={(e) => setSelectedCheckpoint(e.target.value)}
                className="tech-input w-full bg-[#080e1a]"
              >
                {checkpoints.length === 0 ? (
                  <option value="">No saved checkpoints found</option>
                ) : (
                  checkpoints.map(c => (
                    <option key={c.name} value={c.name}>{c.name} (Step {c.step})</option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="text-slate-400 block mb-1">Select Evaluation Dataset (datasets/evaluation/)</label>
              <select
                value={selectedDataset}
                onChange={(e) => setSelectedDataset(e.target.value)}
                className="tech-input w-full bg-[#080e1a]"
              >
                {evalDatasets.length === 0 ? (
                  <option value="">No evaluation datasets found</option>
                ) : (
                  evalDatasets.map(d => (
                    <option key={d.name} value={d.name}>{d.name} ({d.size_mb} MB)</option>
                  ))
                )}
              </select>
            </div>

            <button
              onClick={handleRunEvaluation}
              disabled={evalLoading || !selectedCheckpoint || !selectedDataset}
              className="btn-cyan w-full flex items-center justify-center gap-2 py-2 disabled:opacity-50"
            >
              <IconPlay size={14} /> {evalLoading ? 'Computing Metrics...' : 'Run Benchmark Evaluation'}
            </button>

            {evalResult && (
              <div className="pt-3 border-t border-[#16243b] space-y-3">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2.5 bg-[#05080f] rounded border border-[#16243b]">
                    <div className="text-[10px] text-slate-400">LOSS</div>
                    <div className="text-lg font-tech font-bold text-cyan-300">{evalResult.loss}</div>
                  </div>
                  <div className="p-2.5 bg-[#05080f] rounded border border-[#16243b]">
                    <div className="text-[10px] text-slate-400">PERPLEXITY</div>
                    <div className="text-lg font-tech font-bold text-emerald-400">{evalResult.perplexity}</div>
                  </div>
                  <div className="p-2.5 bg-[#05080f] rounded border border-[#16243b]">
                    <div className="text-[10px] text-slate-400">ACCURACY</div>
                    <div className="text-lg font-tech font-bold text-slate-100">{evalResult.token_accuracy_percent}%</div>
                  </div>
                </div>
                <div className="text-[11px] text-slate-400">
                  Evaluated Tokens: <span className="text-slate-200">{evalResult.evaluated_tokens}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Interactive Generation Tester */}
        <div className="tech-card p-5 rounded-lg space-y-4">
          <h2 className="text-sm font-tech font-bold text-slate-200 uppercase flex items-center gap-2 border-b border-[#16243b] pb-2">
            <IconPlay size={16} className="text-cyan-400" /> Checkpoint Sample Generator
          </h2>

          <div className="space-y-3 font-mono text-xs">
            <div>
              <label className="text-slate-400 block mb-1">Prompt</label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={2}
                className="tech-input w-full resize-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-slate-400 block mb-1">Temperature ({temperature})</label>
                <input
                  type="range"
                  min="0.1"
                  max="1.5"
                  step="0.05"
                  value={temperature}
                  onChange={(e) => setTemperature(parseFloat(e.target.value))}
                  className="w-full"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Top-K</label>
                <input
                  type="number"
                  value={topK}
                  onChange={(e) => setTopK(parseInt(e.target.value))}
                  className="tech-input w-full"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Max Tokens</label>
                <input
                  type="number"
                  value={maxTokens}
                  onChange={(e) => setMaxTokens(parseInt(e.target.value))}
                  className="tech-input w-full"
                />
              </div>
            </div>

            <button
              onClick={handleGenerateSample}
              disabled={genLoading}
              className="btn-cyan w-full py-2 text-xs disabled:opacity-50"
            >
              {genLoading ? 'Sampling Autoregressive Tokens...' : 'Generate Text Sample'}
            </button>

            {generatedText && (
              <div className="p-3 bg-[#05080f] border border-[#16243b] rounded space-y-1">
                <div className="text-[11px] text-slate-400">Generated Output:</div>
                <div className="text-slate-100 whitespace-pre-wrap">{generatedText}</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
