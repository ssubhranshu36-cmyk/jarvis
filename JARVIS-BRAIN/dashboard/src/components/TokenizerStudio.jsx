import React, { useState, useEffect } from 'react';
import { IconKey, IconPlay, IconSearch, IconRefresh } from './Icons';

export default function TokenizerStudio() {
  const [config, setConfig] = useState(null);
  const [vocabSize, setVocabSize] = useState(32000);
  const [specialTokens, setSpecialTokens] = useState('');
  const [datasets, setDatasets] = useState([]);
  const [selectedDataset, setSelectedDataset] = useState('');
  const [trainingStatus, setTrainingStatus] = useState('');
  const [testText, setTestText] = useState('jarvis is an autonomous local artificial intelligence.');
  const [testResult, setTestResult] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [vocabSearchResults, setVocabSearchResults] = useState([]);

  const fetchConfig = async () => {
    try {
      const res = await fetch('/api/tokenizer/config');
      const data = await res.json();
      setConfig(data);
      setVocabSize(data.vocab_size || 32000);
      setSpecialTokens((data.special_tokens || []).join(', '));
    } catch (err) {
      console.error(err);
    }
  };

  const fetchDatasets = async () => {
    try {
      const res = await fetch('/api/datasets?category=pretraining');
      const data = await res.json();
      setDatasets(data.files || []);
      if (data.files && data.files.length > 0) {
        setSelectedDataset(data.files[0].name);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchConfig();
    fetchDatasets();
  }, []);

  const handleTrainTokenizer = async () => {
    if (!selectedDataset) {
      alert('Please select a dataset file from pretraining category first.');
      return;
    }

    try {
      setTrainingStatus('Training custom BPE tokenizer on local corpus...');
      const res = await fetch('/api/tokenizer/train', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: 'pretraining',
          filename: selectedDataset,
          vocab_size: parseInt(vocabSize),
          special_tokens: specialTokens.split(',').map(s => s.trim()).filter(Boolean)
        })
      });
      const data = await res.json();
      if (res.ok) {
        setTrainingStatus(`Tokenizer trained successfully! Final Vocab: ${data.vocab_size} tokens, ${data.merges_count} merges.`);
        fetchConfig();
      } else {
        setTrainingStatus(`Error: ${data.detail || 'Training failed'}`);
      }
    } catch (err) {
      setTrainingStatus(`Error: ${err.message}`);
    }
  };

  const handleTestTokenize = async () => {
    try {
      const res = await fetch('/api/tokenizer/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: testText })
      });
      const data = await res.json();
      setTestResult(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleVocabSearch = async (e) => {
    const q = e.target.value;
    setSearchQuery(q);
    if (!q.trim()) {
      setVocabSearchResults([]);
      return;
    }
    try {
      const res = await fetch(`/api/tokenizer/vocab?search=${encodeURIComponent(q)}&limit=15`);
      const data = await res.json();
      setVocabSearchResults(data.tokens || []);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-tech font-bold text-slate-100 uppercase tracking-wider">
            Tokenizer Studio
          </h1>
          <p className="text-xs font-mono text-slate-400">
            Configure, train, inspect, and test custom Byte-Pair Encoding (BPE) vocabularies locally.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Configuration & Manual Trainer */}
        <div className="tech-card p-5 rounded-lg space-y-4">
          <h2 className="text-sm font-tech font-bold text-slate-200 uppercase flex items-center gap-2 border-b border-[#16243b] pb-2">
            <IconKey size={16} className="text-cyan-400" /> BPE Tokenizer Configuration & Training
          </h2>

          <div className="space-y-3 font-mono text-xs">
            <div>
              <label className="text-slate-400 block mb-1">Target Vocabulary Size</label>
              <input
                type="number"
                value={vocabSize}
                onChange={(e) => setVocabSize(e.target.value)}
                className="tech-input w-full"
              />
            </div>

            <div>
              <label className="text-slate-400 block mb-1">Special Tokens (comma separated)</label>
              <input
                type="text"
                value={specialTokens}
                onChange={(e) => setSpecialTokens(e.target.value)}
                className="tech-input w-full"
              />
            </div>

            <div>
              <label className="text-slate-400 block mb-1">Select Local Corpus File (from datasets/pretraining/)</label>
              <select
                value={selectedDataset}
                onChange={(e) => setSelectedDataset(e.target.value)}
                className="tech-input w-full bg-[#080e1a]"
              >
                {datasets.length === 0 ? (
                  <option value="">No pretraining files found. Upload one first.</option>
                ) : (
                  datasets.map((d) => (
                    <option key={d.name} value={d.name}>{d.name} ({d.size_mb} MB)</option>
                  ))
                )}
              </select>
            </div>

            <div className="pt-2">
              <button
                onClick={handleTrainTokenizer}
                disabled={!selectedDataset}
                className="btn-cyan w-full flex items-center justify-center gap-2 py-2"
              >
                <IconPlay size={14} /> Train Tokenizer Manually
              </button>
            </div>

            {trainingStatus && (
              <div className="p-3 bg-slate-900 border border-[#16243b] rounded text-cyan-300 text-[11px]">
                {trainingStatus}
              </div>
            )}
          </div>
        </div>

        {/* Right: Live Interactive Tokenizer Tester */}
        <div className="tech-card p-5 rounded-lg space-y-4">
          <h2 className="text-sm font-tech font-bold text-slate-200 uppercase flex items-center gap-2 border-b border-[#16243b] pb-2">
            <IconSearch size={16} className="text-cyan-400" /> Live Tokenizer Tester
          </h2>

          <div className="space-y-3 font-mono text-xs">
            <div>
              <label className="text-slate-400 block mb-1">Input Text</label>
              <textarea
                value={testText}
                onChange={(e) => setTestText(e.target.value)}
                rows={3}
                className="tech-input w-full resize-none"
              />
            </div>

            <button
              onClick={handleTestTokenize}
              className="btn-cyan text-xs w-full py-1.5"
            >
              Encode & Tokenize Text
            </button>

            {testResult && (
              <div className="space-y-2 pt-2">
                <div className="text-slate-400">
                  Total Tokens: <span className="text-cyan-300 font-bold">{testResult.token_count}</span>
                </div>
                <div className="p-2.5 bg-[#05080f] border border-[#16243b] rounded max-h-36 overflow-y-auto">
                  <div className="text-[11px] text-slate-400 mb-1">Token IDs Array:</div>
                  <div className="text-cyan-400">[{testResult.tokens?.join(', ')}]</div>
                </div>
                <div className="p-2.5 bg-[#05080f] border border-[#16243b] rounded">
                  <div className="text-[11px] text-slate-400 mb-1">Decoded Text Verification:</div>
                  <div className="text-slate-200">{testResult.decoded}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Vocabulary Search / Inspector */}
      <div className="tech-card p-5 rounded-lg space-y-4">
        <h2 className="text-sm font-tech font-bold text-slate-200 uppercase flex items-center gap-2 border-b border-[#16243b] pb-2">
          <IconSearch size={16} className="text-cyan-400" /> Vocabulary Search & Inspection
        </h2>

        <div className="flex items-center gap-3">
          <input
            type="text"
            placeholder="Search tokens in active vocabulary (e.g., jarvis, the, </w>)..."
            value={searchQuery}
            onChange={handleVocabSearch}
            className="tech-input flex-1"
          />
        </div>

        {vocabSearchResults.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 font-mono text-xs max-h-48 overflow-y-auto pt-2">
            {vocabSearchResults.map((item) => (
              <div key={item.id} className="p-2 bg-[#05080f] border border-[#16243b] rounded flex justify-between">
                <span className="text-slate-300 truncate">{item.token}</span>
                <span className="text-cyan-400 font-bold">#{item.id}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
