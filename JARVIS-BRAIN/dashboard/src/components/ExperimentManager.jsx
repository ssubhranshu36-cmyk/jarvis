import React, { useState, useEffect } from 'react';
import { IconCpu, IconRefresh } from './Icons';

export default function ExperimentManager() {
  const [experiments, setExperiments] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchExperiments = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/experiments');
      const data = await res.json();
      setExperiments(data.experiments || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExperiments();
  }, []);

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-tech font-bold text-slate-100 uppercase tracking-wider">
            Experiment Tracker & Comparison
          </h1>
          <p className="text-xs font-mono text-slate-400">
            Compare training sessions, hyperparameters, final convergence loss, and throughput across runs.
          </p>
        </div>
        <button onClick={fetchExperiments} className="btn-cyan flex items-center gap-1.5 text-xs">
          <IconRefresh size={14} /> Refresh Runs
        </button>
      </div>

      {/* Experiments Table */}
      <div className="tech-card rounded-lg overflow-hidden">
        <div className="p-3 border-b border-[#16243b] bg-slate-900/40 text-xs font-mono text-slate-400 flex justify-between items-center">
          <span>RUN CATALOG ({experiments.length})</span>
          <span>DATABASE: brain.db (LOCAL SQLITE)</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs font-mono text-slate-400">Loading experiments...</div>
        ) : experiments.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <IconCpu size={24} className="mx-auto text-slate-600" />
            <div className="text-xs font-mono text-slate-400">No training sessions recorded in experiments/ or brain.db yet.</div>
            <div className="text-[11px] font-mono text-slate-500">Initiate training from the Control Center to start recording.</div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead className="bg-[#05080f] text-slate-400 border-b border-[#16243b]">
                <tr>
                  <th className="p-3 font-semibold">RUN ID</th>
                  <th className="p-3 font-semibold">STATUS</th>
                  <th className="p-3 font-semibold">STEPS</th>
                  <th className="p-3 font-semibold">FINAL LOSS</th>
                  <th className="p-3 font-semibold">STARTED</th>
                  <th className="p-3 font-semibold">DURATION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#16243b]">
                {experiments.map((run) => (
                  <tr key={run.run_id} className="hover:bg-slate-800/30">
                    <td className="p-3 text-cyan-300 font-bold">{run.run_id}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        run.status === 'COMPLETED' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400' :
                        run.status === 'RUNNING' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400' :
                        'bg-slate-700/30 text-slate-400 border border-slate-600'
                      }`}>
                        {run.status || 'FINISHED'}
                      </span>
                    </td>
                    <td className="p-3 text-slate-200">{run.final_step || 0}</td>
                    <td className="p-3 text-cyan-400 font-bold">{run.final_loss ?? 'N/A'}</td>
                    <td className="p-3 text-slate-400">{run.started_at ? new Date(run.started_at).toLocaleDateString() : 'N/A'}</td>
                    <td className="p-3 text-slate-400">{run.duration_seconds ? `${run.duration_seconds}s` : 'N/A'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
