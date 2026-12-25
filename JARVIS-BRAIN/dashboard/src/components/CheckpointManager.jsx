import React, { useState, useEffect } from 'react';
import { IconSave, IconTrash, IconRefresh } from './Icons';

export default function CheckpointManager() {
  const [checkpoints, setCheckpoints] = useState([]);
  const [selectedMeta, setSelectedMeta] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchCheckpoints = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/checkpoints');
      const data = await res.json();
      setCheckpoints(data.checkpoints || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCheckpoints();
  }, []);

  const handleInspect = async (name) => {
    try {
      const res = await fetch(`/api/checkpoints/inspect?name=${encodeURIComponent(name)}`);
      const data = await res.json();
      setSelectedMeta(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (name) => {
    if (!window.confirm(`Permanently delete checkpoint ${name} from disk?`)) return;
    try {
      const res = await fetch(`/api/checkpoints?name=${encodeURIComponent(name)}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        fetchCheckpoints();
        if (selectedMeta?.name === name) {
          setSelectedMeta(null);
        }
      }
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
            Checkpoint Catalog & Manager
          </h1>
          <p className="text-xs font-mono text-slate-400">
            Inspect, manage, and verify physical model weights (.pt files) on local disk.
          </p>
        </div>
        <button onClick={fetchCheckpoints} className="btn-cyan flex items-center gap-1.5 text-xs">
          <IconRefresh size={14} /> Refresh Checkpoints
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Checkpoint Catalog Table */}
        <div className="lg:col-span-2 tech-card rounded-lg overflow-hidden">
          <div className="p-3 border-b border-[#16243b] bg-slate-900/40 text-xs font-mono text-slate-400 flex justify-between items-center">
            <span>SAVED CHECKPOINTS ({checkpoints.length})</span>
            <span>STORAGE: LOCAL DISK ONLY</span>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs font-mono text-slate-400">Loading catalog...</div>
          ) : checkpoints.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <IconSave size={24} className="mx-auto text-slate-600" />
              <div className="text-xs font-mono text-slate-400">No saved checkpoints found in checkpoints/.</div>
              <div className="text-[11px] font-mono text-slate-500">Run training to generate authentic step checkpoints.</div>
            </div>
          ) : (
            <div className="divide-y divide-[#16243b]">
              {checkpoints.map((cp) => (
                <div key={cp.name} className="p-3.5 flex items-center justify-between hover:bg-slate-800/30 transition-colors">
                  <div>
                    <div className="font-mono text-xs text-cyan-300 font-bold">{cp.name}</div>
                    <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                      Step: <span className="text-slate-200">{cp.step}</span> | Epoch: <span className="text-slate-200">{cp.epoch}</span> | Loss: <span className="text-cyan-400">{cp.loss ?? 'N/A'}</span> | Size: <span className="text-slate-200">{cp.size_mb} MB</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleInspect(cp.name)}
                      className="px-2.5 py-1 text-xs font-mono rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700"
                    >
                      Inspect
                    </button>
                    <button
                      onClick={() => handleDelete(cp.name)}
                      className="p-1 rounded text-rose-400 hover:bg-rose-500/20"
                      title="Delete"
                    >
                      <IconTrash size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Col: Metadata Inspector */}
        <div className="tech-card p-4 rounded-lg space-y-3">
          <h2 className="text-sm font-tech font-bold text-slate-200 uppercase flex items-center justify-between border-b border-[#16243b] pb-2">
            <span>Checkpoint Metadata</span>
            <span className="text-[10px] font-mono text-cyan-400">
              {selectedMeta?.name || 'Select a checkpoint'}
            </span>
          </h2>

          {selectedMeta ? (
            <div className="space-y-3 font-mono text-xs">
              <div className="p-2.5 bg-[#05080f] border border-[#16243b] rounded space-y-1">
                <div>Path: <span className="text-slate-300 text-[10px] break-all">{selectedMeta.path}</span></div>
                <div>Files Included: <span className="text-slate-200">{selectedMeta.files?.length || 0}</span></div>
              </div>

              <div className="space-y-1 text-slate-300">
                <div className="text-slate-400 font-bold">Files on Disk:</div>
                {selectedMeta.files?.map((f) => (
                  <div key={f.name} className="flex justify-between text-[11px] p-1 bg-slate-900/50 rounded">
                    <span>{f.name}</span>
                    <span className="text-slate-400">{f.size_mb} MB</span>
                  </div>
                ))}
              </div>

              {selectedMeta.metadata && (
                <div className="border border-[#16243b] rounded bg-[#05080f] p-2.5 max-h-48 overflow-y-auto">
                  <div className="text-slate-400 text-[10px] mb-1">Configuration Snapshot:</div>
                  <pre className="text-[10px] text-slate-300">
                    {JSON.stringify(selectedMeta.metadata, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          ) : (
            <div className="p-8 text-center text-xs font-mono text-slate-500">
              Click "Inspect" on any checkpoint to view disk metadata, weights, and configuration states.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
