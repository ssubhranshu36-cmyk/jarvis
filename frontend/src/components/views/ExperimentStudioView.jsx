import React, { useState, useEffect } from 'react';

export default function ExperimentStudioView() {
  const [runs, setRuns] = useState([]);
  const [selectedA, setSelectedA] = useState('');
  const [selectedB, setSelectedB] = useState('');
  const [comparison, setComparison] = useState(null);
  const [toast, setToast] = useState(null);

  const showNotification = (msg, type = 'info') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadRuns = async () => {
    try {
      const res = await fetch('/brain-api/experiments/list').catch(() => null);
      if (res && res.ok) {
        const data = await res.json();
        setRuns(data || []);
        if (data && data.length >= 2) {
          setSelectedA(data[0].run_id);
          setSelectedB(data[1].run_id);
        }
      }
    } catch (e) {
      console.warn(e);
    }
  };

  useEffect(() => {
    loadRuns();
  }, []);

  const handleCompare = async () => {
    if (!selectedA || !selectedB) return;
    try {
      const res = await fetch('/brain-api/experiments/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ run_a: selectedA, run_b: selectedB }),
      });
      if (res.ok) {
        const data = await res.json();
        setComparison(data);
      }
    } catch (e) {
      showNotification(`Compare error: ${e.message}`, 'error');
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
            EXPERIMENT MANAGER
          </h1>
          <p className="text-xs text-slate-400 mt-1 font-sans">
            Track experiment runs, compare hyperparameters side-by-side, and inspect logs.
          </p>
        </div>
      </div>

      {/* Runs Table */}
      <div className="bg-[#090e18]/85 backdrop-blur-xl border border-cyan-500/20 rounded-xl p-4 shadow-[0_10px_35px_rgba(0,0,0,0.6)] mb-6">
        <h3 className="font-orbitron text-xs font-bold text-white uppercase tracking-wider mb-3">
          Recorded Runs
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-cyan-500/20 text-slate-400 text-[11px] uppercase tracking-wider">
                <th className="py-2.5 px-3">Run ID</th>
                <th className="py-2.5 px-3">Architecture</th>
                <th className="py-2.5 px-3">LR</th>
                <th className="py-2.5 px-3">Batch</th>
                <th className="py-2.5 px-3">Optimizer</th>
                <th className="py-2.5 px-3">Log Lines</th>
                <th className="py-2.5 px-3">Started</th>
                <th className="py-2.5 px-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              {runs.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-8 text-center text-slate-500 font-sans">
                    No experiment runs registered. Initiating training sessions will log runs here.
                  </td>
                </tr>
              ) : (
                runs.map((r) => (
                  <tr key={r.run_id} className="border-b border-cyan-500/10 hover:bg-cyan-950/20 transition-colors">
                    <td className="py-2.5 px-3 font-semibold text-cyan-300">{r.run_id}</td>
                    <td className="py-2.5 px-3 text-white">{r.model_name}</td>
                    <td className="py-2.5 px-3 text-slate-300 font-mono text-[11px]">{r.learning_rate || 'N/A'}</td>
                    <td className="py-2.5 px-3 text-slate-300 font-bold">{r.batch_size || 'N/A'}</td>
                    <td className="py-2.5 px-3 text-slate-400">{r.optimizer || 'N/A'}</td>
                    <td className="py-2.5 px-3 text-slate-400">{r.log_lines}</td>
                    <td className="py-2.5 px-3 text-slate-500 text-[11px]">{new Date(r.started_at).toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-right">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        r.status === 'RUNNING' ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/40' : 'bg-[#060a12] text-slate-400 border border-cyan-500/20'
                      }`}>
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Side-by-Side Comparison Tool */}
      {runs.length >= 2 && (
        <div className="bg-[#090e18]/85 backdrop-blur-xl border border-cyan-500/20 rounded-xl p-5 shadow-[0_10px_35px_rgba(0,0,0,0.6)]">
          <h3 className="font-orbitron text-xs font-bold text-white uppercase tracking-wider mb-3">
            Hyperparameter Differential Analysis
          </h3>

          <div className="flex gap-4 mb-4 text-xs">
            <div className="flex-1">
              <label className="text-slate-400 block mb-1">Baseline Run A</label>
              <select
                value={selectedA}
                onChange={(e) => setSelectedA(e.target.value)}
                className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-white"
              >
                {runs.map((r) => (
                  <option key={r.run_id} value={r.run_id}>{r.run_id}</option>
                ))}
              </select>
            </div>
            <div className="flex-1">
              <label className="text-slate-400 block mb-1">Comparison Run B</label>
              <select
                value={selectedB}
                onChange={(e) => setSelectedB(e.target.value)}
                className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-white"
              >
                {runs.map((r) => (
                  <option key={r.run_id} value={r.run_id}>{r.run_id}</option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <button
                onClick={handleCompare}
                className="px-4 py-1.5 rounded bg-cyan-500/25 border border-cyan-400 text-cyan-100 text-xs hover:bg-cyan-500/40 cursor-pointer"
              >
                Compare
              </button>
            </div>
          </div>

          {comparison && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-cyan-500/20 text-slate-400">
                    <th className="py-2 px-3">Parameter</th>
                    <th className="py-2 px-3 text-cyan-300">{comparison.run_a}</th>
                    <th className="py-2 px-3 text-cyan-300">{comparison.run_b}</th>
                    <th className="py-2 px-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.comparison?.map((row, i) => (
                    <tr key={i} className="border-b border-cyan-500/10">
                      <td className="py-1.5 px-3 font-semibold text-white">{row.parameter}</td>
                      <td className="py-1.5 px-3 text-slate-300">{JSON.stringify(row.run_a)}</td>
                      <td className="py-1.5 px-3 text-slate-300">{JSON.stringify(row.run_b)}</td>
                      <td className="py-1.5 px-3 text-right">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] ${
                          row.matches ? 'bg-emerald-950/60 text-emerald-400' : 'bg-amber-950/60 text-amber-400'
                        }`}>
                          {row.matches ? 'MATCH' : 'DIFF'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
