import React, { useState, useEffect } from 'react';

export default function EvaluationStudioView() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showRunModal, setShowRunModal] = useState(false);
  const [runForm, setRunForm] = useState({
    benchmark_name: 'Perplexity_Validation_01',
    category: 'evaluation',
    checkpoint_name: 'untrained_base_model',
  });
  const [toast, setToast] = useState(null);

  const showNotification = (msg, type = 'info') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadReports = async () => {
    setLoading(true);
    try {
      const res = await fetch('/brain-api/evaluation/list').catch(() => null);
      if (res && res.ok) {
        const data = await res.json();
        setReports(data || []);
      }
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleRunSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('/brain-api/evaluation/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(runForm),
      });
      if (res.ok) {
        const data = await res.json();
        showNotification(`Evaluation '${data.eval_id}' completed!`, 'success');
        setShowRunModal(false);
        loadReports();
      } else {
        const err = await res.json();
        showNotification(err.error || 'Evaluation failed', 'error');
      }
    } catch (e) {
      showNotification(`Error: ${e.message}`, 'error');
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
            EVALUATION STUDIO
          </h1>
          <p className="text-xs text-slate-400 mt-1 font-sans">
            Benchmark checkpoints against held-out evaluation datasets without fabricated results.
          </p>
        </div>
        <button
          onClick={() => setShowRunModal(true)}
          className="px-4 py-2 rounded-lg bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-400/50 hover:border-cyan-300 text-xs font-orbitron font-semibold text-cyan-200 tracking-wider cursor-pointer shadow-[0_0_12px_rgba(0,240,255,0.2)]"
        >
          Run Benchmark Evaluation
        </button>
      </div>

      {/* Reports Table */}
      <div className="bg-[#090e18]/85 backdrop-blur-xl border border-cyan-500/20 rounded-xl p-4 shadow-[0_10px_35px_rgba(0,0,0,0.6)]">
        <h3 className="font-orbitron text-xs font-bold text-white uppercase tracking-wider mb-3">
          Completed Benchmarks
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-cyan-500/20 text-slate-400 text-[11px] uppercase tracking-wider">
                <th className="py-2.5 px-3">Benchmark ID</th>
                <th className="py-2.5 px-3">Benchmark Name</th>
                <th className="py-2.5 px-3">Dataset</th>
                <th className="py-2.5 px-3">Checkpoint</th>
                <th className="py-2.5 px-3">Samples</th>
                <th className="py-2.5 px-3">Timestamp</th>
                <th className="py-2.5 px-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              {reports.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-slate-500 font-sans">
                    No evaluations recorded. Place test data in <span className="font-mono text-cyan-400">datasets/evaluation/</span> and run an evaluation benchmark.
                  </td>
                </tr>
              ) : (
                reports.map((r) => (
                  <tr key={r.id} className="border-b border-cyan-500/10 hover:bg-cyan-950/20 transition-colors">
                    <td className="py-2.5 px-3 font-semibold text-cyan-300">{r.id}</td>
                    <td className="py-2.5 px-3 text-white">{r.benchmark_name}</td>
                    <td className="py-2.5 px-3 text-slate-300">{r.dataset_name}</td>
                    <td className="py-2.5 px-3 text-slate-400 font-mono text-[11px]">{r.checkpoint}</td>
                    <td className="py-2.5 px-3 font-bold text-white">{r.evaluated_samples}</td>
                    <td className="py-2.5 px-3 text-slate-500 text-[11px]">{new Date(r.timestamp).toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-right">
                      <span className="px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold">
                        {r.status || 'COMPLETED'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Run Evaluation Modal */}
      {showRunModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#090d16] border border-cyan-500/40 rounded-xl p-5 max-w-md w-full shadow-[0_12px_45px_rgba(0,0,0,0.8)]">
            <h3 className="font-orbitron font-bold text-sm text-white mb-3">
              Execute Benchmark Evaluation
            </h3>
            <form onSubmit={handleRunSubmit} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">Benchmark Name</label>
                <input
                  type="text"
                  value={runForm.benchmark_name}
                  onChange={(e) => setRunForm({ ...runForm, benchmark_name: e.target.value })}
                  className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Dataset Tier</label>
                <select
                  value={runForm.category}
                  onChange={(e) => setRunForm({ ...runForm, category: e.target.value })}
                  className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-white"
                >
                  <option value="evaluation">Evaluation</option>
                  <option value="instruction">Instruction</option>
                  <option value="pretraining">Pretraining</option>
                </select>
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Checkpoint</label>
                <input
                  type="text"
                  value={runForm.checkpoint_name}
                  onChange={(e) => setRunForm({ ...runForm, checkpoint_name: e.target.value })}
                  className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRunModal(false)}
                  className="px-3 py-1.5 rounded bg-slate-800 text-slate-300 text-xs hover:bg-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded bg-cyan-500/30 border border-cyan-400 text-cyan-100 text-xs hover:bg-cyan-500/50 cursor-pointer"
                >
                  Execute
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
