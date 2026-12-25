import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';

export default function DatasetStudioView() {
  const [activeCat, setActiveCat] = useState('raw');
  const [datasetsSummary, setDatasetsSummary] = useState(null);
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [inspectData, setInspectData] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState({ filename: '', content: '' });
  const [toast, setToast] = useState(null);

  const categories = [
    { id: 'raw', label: 'Raw (Source)', desc: 'Untouched original source files (Protected)' },
    { id: 'processed', label: 'Processed', desc: 'Normalized and clean data sequences' },
    { id: 'pretraining', label: 'Pretraining', desc: 'Large causal language corpora' },
    { id: 'instruction', label: 'Instruction', desc: 'Supervised instruction pairs (.jsonl)' },
    { id: 'conversations', label: 'Conversations', desc: 'Multi-turn dialogue transcripts' },
    { id: 'programming', label: 'Programming', desc: 'Source code and repository files' },
    { id: 'evaluation', label: 'Evaluation', desc: 'Held-out validation benchmarks' },
  ];

  const showNotification = (msg, type = 'info') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/brain-api/datasets/list').catch(() => null);
      if (res && res.ok) {
        const data = await res.json();
        setFiles(data[activeCat] || []);
      } else {
        // Fallback local representation
        setFiles([]);
      }
    } catch (e) {
      setFiles([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeCat]);

  const handleInspect = async (filename) => {
    try {
      const res = await fetch(`/brain-api/datasets/inspect?category=${activeCat}&filename=${encodeURIComponent(filename)}&max_samples=10`);
      if (res.ok) {
        const data = await res.json();
        setInspectData(data);
      }
    } catch (e) {
      showNotification(`Inspection error: ${e.message}`, 'error');
    }
  };

  const handleValidate = async (filename) => {
    try {
      const res = await fetch(`/brain-api/datasets/validate?category=${activeCat}&filename=${encodeURIComponent(filename)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.valid) {
          showNotification(`File '${filename}' valid (${data.record_count} records)`, 'success');
        } else {
          showNotification(`Validation issues: ${data.errors?.join(', ') || 'Invalid syntax'}`, 'error');
        }
      }
    } catch (e) {
      showNotification(`Validation error: ${e.message}`, 'error');
    }
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    if (!addForm.filename.trim()) return;
    try {
      const res = await fetch('/brain-api/datasets/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: activeCat,
          filename: addForm.filename.trim(),
          content: addForm.content,
        }),
      });
      if (res.ok) {
        showNotification(`Dataset '${addForm.filename}' created in '${activeCat}'`, 'success');
        setShowAddModal(false);
        setAddForm({ filename: '', content: '' });
        loadData();
      }
    } catch (e) {
      showNotification(`Error: ${e.message}`, 'error');
    }
  };

  return (
    <div className="w-full h-full flex flex-col p-6 overflow-y-auto font-mono select-none text-slate-200">
      {/* Toast Notification */}
      {toast && (
        <div className={`fixed top-4 right-8 z-50 px-4 py-2 rounded-lg text-xs font-semibold shadow-lg backdrop-blur-md border ${
          toast.type === 'success' ? 'bg-emerald-950/90 text-emerald-300 border-emerald-500/40' :
          toast.type === 'error' ? 'bg-rose-950/90 text-rose-300 border-rose-500/40' :
          'bg-cyan-950/90 text-cyan-300 border-cyan-500/40'
        }`}>
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-cyan-500/20 mb-6">
        <div>
          <h1 className="font-orbitron text-xl font-bold text-white tracking-widest text-glow">
            DATASET MANAGER
          </h1>
          <p className="text-xs text-slate-400 mt-1 font-sans">
            Inspect, validate, and organize training data across strict tier boundaries.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="px-4 py-2 rounded-lg bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-400/50 hover:border-cyan-300 text-xs font-orbitron font-semibold text-cyan-200 tracking-wider flex items-center gap-2 cursor-pointer shadow-[0_0_12px_rgba(0,240,255,0.2)]"
        >
          <span>+ Add Manual Dataset</span>
        </button>
      </div>

      {/* Category Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-3 mb-5 border-b border-cyan-500/15">
        {categories.map((c) => {
          const isActive = activeCat === c.id;
          return (
            <button
              key={c.id}
              onClick={() => setActiveCat(c.id)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-mono tracking-wider uppercase transition-all whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-cyan-500/25 border border-cyan-400 text-white shadow-[0_0_10px_rgba(0,240,255,0.3)] font-bold'
                  : 'bg-[#090d16]/70 border border-cyan-500/20 text-slate-400 hover:text-cyan-200 hover:bg-cyan-950/30'
              }`}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      {/* Main Table Panel */}
      <div className="bg-[#090e18]/85 backdrop-blur-xl border border-cyan-500/20 rounded-xl p-4 shadow-[0_10px_35px_rgba(0,0,0,0.6)]">
        <div className="flex justify-between items-center mb-3 text-xs text-slate-400">
          <span>Active Directory: <code className="text-cyan-300">datasets/{activeCat}/</code></span>
          <span>{files.length} Files Present</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-cyan-500/20 text-slate-400 text-[11px] uppercase tracking-wider">
                <th className="py-2.5 px-3">Filename</th>
                <th className="py-2.5 px-3">Size</th>
                <th className="py-2.5 px-3">Lines</th>
                <th className="py-2.5 px-3">Format</th>
                <th className="py-2.5 px-3">Modified</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {files.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-8 text-center text-slate-500 font-sans">
                    No files found in <span className="font-mono text-cyan-400/80">datasets/{activeCat}/</span>. Click "+ Add Manual Dataset" to upload or create records.
                  </td>
                </tr>
              ) : (
                files.map((f) => (
                  <tr key={f.name} className="border-b border-cyan-500/10 hover:bg-cyan-950/20 transition-colors">
                    <td className="py-2.5 px-3 font-semibold text-white">{f.name}</td>
                    <td className="py-2.5 px-3 text-slate-300">{f.size_formatted || `${f.size_mb} MB`}</td>
                    <td className="py-2.5 px-3 text-slate-400">{f.line_count || '--'}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-1.5 py-0.5 rounded bg-cyan-950/60 border border-cyan-500/30 text-[10px] text-cyan-300">
                        {f.extension}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 text-[11px]">{new Date(f.modified_at).toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-right space-x-2">
                      <button
                        onClick={() => handleInspect(f.name)}
                        className="px-2 py-1 rounded bg-cyan-950/50 hover:bg-cyan-900 border border-cyan-500/30 text-cyan-300 text-[10px] cursor-pointer"
                      >
                        Inspect
                      </button>
                      <button
                        onClick={() => handleValidate(f.name)}
                        className="px-2 py-1 rounded bg-cyan-950/50 hover:bg-cyan-900 border border-cyan-500/30 text-cyan-300 text-[10px] cursor-pointer"
                      >
                        Validate
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inspect View Modal/Box */}
      {inspectData && (
        <div className="mt-5 bg-[#090e18]/90 backdrop-blur-xl border border-cyan-500/30 rounded-xl p-4 shadow-[0_10px_35px_rgba(0,0,0,0.7)]">
          <div className="flex justify-between items-center pb-2 border-b border-cyan-500/20 mb-3">
            <span className="font-orbitron text-xs font-bold text-cyan-200">
              INSPECTION: {inspectData.filename}
            </span>
            <button
              onClick={() => setInspectData(null)}
              className="text-slate-400 hover:text-white text-xs cursor-pointer"
            >
              ✕ Close
            </button>
          </div>
          <div className="text-[11px] text-slate-300 mb-2">
            Inspected Samples: <strong>{inspectData.sample_count}</strong> | Schema Keys: <code className="text-cyan-300">{inspectData.schema_keys?.join(', ') || 'N/A'}</code>
          </div>
          <pre className="p-3 bg-[#05080e] border border-cyan-500/20 rounded text-[11px] text-slate-300 max-h-56 overflow-y-auto">
            {JSON.stringify(inspectData.samples, null, 2)}
          </pre>
        </div>
      )}

      {/* Add Dataset Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#090d16] border border-cyan-500/40 rounded-xl p-5 max-w-lg w-full shadow-[0_12px_45px_rgba(0,0,0,0.8)]">
            <h3 className="font-orbitron font-bold text-sm text-white mb-3">
              Add Manual Dataset: {activeCat.toUpperCase()}
            </h3>
            <form onSubmit={handleAddSubmit} className="space-y-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Filename (.jsonl, .txt, .csv)</label>
                <input
                  type="text"
                  value={addForm.filename}
                  onChange={(e) => setAddForm({ ...addForm, filename: e.target.value })}
                  placeholder="sample_prompts.jsonl"
                  className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Content</label>
                <textarea
                  rows="6"
                  value={addForm.content}
                  onChange={(e) => setAddForm({ ...addForm, content: e.target.value })}
                  placeholder='{"prompt": "Calculate trajectory", "response": "Trajectory locked."}'
                  className="w-full bg-[#05080e] border border-cyan-500/30 rounded p-2.5 text-xs text-white outline-none focus:border-cyan-400 font-mono"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3 py-1.5 rounded bg-slate-800 text-slate-300 text-xs hover:bg-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded bg-cyan-500/30 border border-cyan-400 text-cyan-100 text-xs hover:bg-cyan-500/50 cursor-pointer"
                >
                  Create File
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
