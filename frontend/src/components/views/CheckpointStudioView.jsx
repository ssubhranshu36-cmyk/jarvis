import React, { useState, useEffect } from 'react';

export default function CheckpointStudioView() {
  const [checkpoints, setCheckpoints] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({ step: 1000, epoch: 1, note: '' });
  const [toast, setToast] = useState(null);

  const showNotification = (msg, type = 'info') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadCheckpoints = async () => {
    try {
      const res = await fetch('/brain-api/checkpoints/list').catch(() => null);
      if (res && res.ok) {
        const data = await res.json();
        setCheckpoints(data || []);
      }
    } catch (e) {
      console.warn(e);
    }
  };

  useEffect(() => {
    loadCheckpoints();
  }, []);

  const handleCreateSnapshot = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('/brain-api/checkpoints/snapshot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createForm),
      });
      if (res.ok) {
        const data = await res.json();
        showNotification(`Checkpoint '${data.checkpoint_name}' created`, 'success');
        setShowCreateModal(false);
        loadCheckpoints();
      }
    } catch (e) {
      showNotification(`Snapshot error: ${e.message}`, 'error');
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
            CHECKPOINT MANAGER
          </h1>
          <p className="text-xs text-slate-400 mt-1 font-sans">
            Inspect, organize, and manage weight snapshots and step checkpoints.
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="px-4 py-2 rounded-lg bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-400/50 hover:border-cyan-300 text-xs font-orbitron font-semibold text-cyan-200 tracking-wider cursor-pointer shadow-[0_0_12px_rgba(0,240,255,0.2)]"
        >
          Create Checkpoint Snapshot
        </button>
      </div>

      {/* Checkpoints Table */}
      <div className="bg-[#090e18]/85 backdrop-blur-xl border border-cyan-500/20 rounded-xl p-4 shadow-[0_10px_35px_rgba(0,0,0,0.6)]">
        <h3 className="font-orbitron text-xs font-bold text-white uppercase tracking-wider mb-3">
          Saved Weight Checkpoints
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-cyan-500/20 text-slate-400 text-[11px] uppercase tracking-wider">
                <th className="py-2.5 px-3">Name</th>
                <th className="py-2.5 px-3">Step</th>
                <th className="py-2.5 px-3">Epoch</th>
                <th className="py-2.5 px-3">Size</th>
                <th className="py-2.5 px-3">Created</th>
                <th className="py-2.5 px-3">Note</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {checkpoints.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-slate-500 font-sans">
                    No checkpoints recorded in <span className="font-mono text-cyan-400">checkpoints/</span>. Snapshots will appear here during training runs or manual snapshots.
                  </td>
                </tr>
              ) : (
                checkpoints.map((c) => (
                  <tr key={c.name} className="border-b border-cyan-500/10 hover:bg-cyan-950/20 transition-colors">
                    <td className="py-2.5 px-3 font-semibold text-cyan-300">{c.name}</td>
                    <td className="py-2.5 px-3 font-bold text-white">{c.step}</td>
                    <td className="py-2.5 px-3 text-slate-300">{c.epoch}</td>
                    <td className="py-2.5 px-3 text-slate-400">{c.size_mb} MB</td>
                    <td className="py-2.5 px-3 text-slate-500 text-[11px]">{new Date(c.created_at).toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-slate-400 truncate max-w-xs">{c.note || 'None'}</td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        onClick={() => alert(`Checkpoint: ${c.name}\nStep: ${c.step}\nPath: ${c.path}`)}
                        className="px-2 py-1 rounded bg-cyan-950/50 hover:bg-cyan-900 border border-cyan-500/30 text-cyan-300 text-[10px] cursor-pointer"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Snapshot Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#090d16] border border-cyan-500/40 rounded-xl p-5 max-w-md w-full shadow-[0_12px_45px_rgba(0,0,0,0.8)]">
            <h3 className="font-orbitron font-bold text-sm text-white mb-3">
              Create Checkpoint Snapshot
            </h3>
            <form onSubmit={handleCreateSnapshot} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">Step Number</label>
                <input
                  type="number"
                  value={createForm.step}
                  onChange={(e) => setCreateForm({ ...createForm, step: parseInt(e.target.value) || 0 })}
                  className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Epoch</label>
                <input
                  type="number"
                  value={createForm.epoch}
                  onChange={(e) => setCreateForm({ ...createForm, epoch: parseInt(e.target.value) || 1 })}
                  className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Note</label>
                <input
                  type="text"
                  value={createForm.note}
                  onChange={(e) => setCreateForm({ ...createForm, note: e.target.value })}
                  placeholder="Baseline snapshot"
                  className="w-full bg-[#05080e] border border-cyan-500/30 rounded px-3 py-1.5 text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3 py-1.5 rounded bg-slate-800 text-slate-300 text-xs hover:bg-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded bg-cyan-500/30 border border-cyan-400 text-cyan-100 text-xs hover:bg-cyan-500/50 cursor-pointer"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
