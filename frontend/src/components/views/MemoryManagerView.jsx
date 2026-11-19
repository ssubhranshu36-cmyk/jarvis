import React, { useState, useEffect } from 'react';
import HudCard from '../common/HudCard';
import EmptyState from '../common/EmptyState';
import { api } from '../../services/api';

export default function MemoryManagerView() {
  const [items, setItems] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [statusMsg, setStatusMsg] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadStorage = async () => {
    setIsLoading(true);
    try {
      const res = await api.listStorage();
      setItems(res.items || {});
    } catch (e) {
      console.warn('Storage fetch failed', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadStorage();
  }, []);

  const handleSetKey = async (e) => {
    e.preventDefault();
    if (!newKey.trim() || !newValue.trim()) return;

    try {
      await api.setStorageKey(newKey.trim(), newValue.trim());
      setStatusMsg(`Persisted memory record: '${newKey.trim()}'`);
      setNewKey('');
      setNewValue('');
      loadStorage();
      setTimeout(() => setStatusMsg(null), 3500);
    } catch (err) {
      setStatusMsg(`Error: ${err.message}`);
    }
  };

  const handleDeleteKey = async (key) => {
    try {
      await api.deleteStorageKey(key);
      setStatusMsg(`Purged record: '${key}'`);
      loadStorage();
      setTimeout(() => setStatusMsg(null), 2500);
    } catch (err) {
      setStatusMsg(`Error: ${err.message}`);
    }
  };

  const allKeys = Object.keys(items);
  const filteredKeys = allKeys.filter((k) =>
    k.toLowerCase().includes(searchTerm.toLowerCase()) ||
    String(items[k]?.value || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12 font-mono">
      {/* Header Banner */}
      <div className="p-4 rounded-lg bg-[#021320]/80 border border-cyan-500/40 backdrop-blur-md flex flex-wrap items-center justify-between gap-4 shadow-[0_0_25px_rgba(0,243,255,0.12)]">
        <div>
          <div className="hud-orbitron text-sm font-bold text-cyan-200 tracking-[0.2em] text-glow">
            QUANTUM MEMORY & PERSISTENT VAULT
          </div>
          <div className="text-[11px] text-cyan-400/70 tracking-wider">
            STORAGE ENGINE: SQLITE 3 // CROSS-DEVICE SHARED MEMORY VAULT
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-cyan-300 font-bold px-2.5 py-1 rounded bg-cyan-950/60 border border-cyan-400/30">
            TOTAL RECORDS: {allKeys.length}
          </span>
          <button
            onClick={loadStorage}
            className="px-2.5 py-1 text-[10px] hud-orbitron uppercase tracking-wider text-cyan-300 hover:text-white bg-cyan-950/40 hover:bg-cyan-900 border border-cyan-500/30 rounded transition-all cursor-pointer"
          >
            REFRESH ⟳
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3 rounded bg-cyan-950/50 border border-cyan-400 text-xs text-cyan-200">
          {statusMsg}
        </div>
      )}

      {/* Grid: Create Record & Search */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Insert Record Form */}
        <HudCard
          title="INSERT MEMORY RECORD"
          subtitle="PERSIST KEY-VALUE SNAPSHOT"
          badge="WRITE"
          className="lg:col-span-1"
        >
          <form onSubmit={handleSetKey} className="space-y-3">
            <div>
              <label className="text-[10px] text-cyan-500/80 block mb-1">KEY IDENTIFIER:</label>
              <input
                type="text"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                placeholder="e.g. user_preference, pilot_callsign..."
                className="w-full bg-[#011422]/80 border border-cyan-500/40 focus:border-cyan-300 rounded px-3 py-1.5 text-xs text-cyan-200 font-mono outline-none"
              />
            </div>
            <div>
              <label className="text-[10px] text-cyan-500/80 block mb-1">RECORD VALUE:</label>
              <textarea
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                placeholder="Enter string, JSON, or configuration..."
                rows={3}
                className="w-full bg-[#011422]/80 border border-cyan-500/40 focus:border-cyan-300 rounded px-3 py-1.5 text-xs text-cyan-200 font-mono outline-none resize-none"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2 text-xs hud-orbitron font-bold uppercase tracking-wider text-cyan-300 bg-cyan-950/70 hover:bg-cyan-800 border border-cyan-400/40 rounded transition-all cursor-pointer shadow-[0_0_12px_rgba(0,243,255,0.2)]"
            >
              SAVE TO VAULT
            </button>
          </form>
        </HudCard>

        {/* Vault Table & Search */}
        <HudCard
          title="ACTIVE MEMORY REGISTRY"
          subtitle="INDEXED SQLITE KEY-VALUE ENTRIES"
          badge={`${filteredKeys.length} MATCHES`}
          className="lg:col-span-2"
          action={
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter memory..."
              className="bg-[#011422]/80 border border-cyan-500/40 rounded px-2.5 py-1 text-[11px] text-cyan-200 outline-none w-36"
            />
          }
        >
          {filteredKeys.length === 0 ? (
            <EmptyState
              title={searchTerm ? 'NO RECORDS MATCH FILTER' : 'MEMORY VAULT EMPTY'}
              description={
                searchTerm
                  ? `No memory keys match query '${searchTerm}'.`
                  : 'No memory items stored yet. Insert a key-value record above.'
              }
              icon="🗄️"
            />
          ) : (
            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {filteredKeys.map((k) => {
                const item = items[k] || {};
                const val = typeof item.value === 'object' ? JSON.stringify(item.value) : String(item.value ?? '');
                const ts = item.updated_at ? new Date(item.updated_at).toLocaleString() : 'SYSTEM INITIAL';

                return (
                  <div
                    key={k}
                    className="p-3 rounded bg-[#011422]/70 border border-cyan-500/20 hover:border-cyan-400/50 transition-all flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1 overflow-hidden flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-cyan-200 font-bold text-xs">{k}</span>
                        <span className="text-[9px] text-cyan-600 font-mono">[{ts}]</span>
                      </div>
                      <div className="text-[11px] text-cyan-400/80 break-all font-mono">
                        {val}
                      </div>
                    </div>

                    <button
                      onClick={() => handleDeleteKey(k)}
                      title="Purge key"
                      className="text-red-400/80 hover:text-red-200 px-2 py-0.5 rounded text-[10px] bg-red-950/30 hover:bg-red-950/80 border border-red-500/30 cursor-pointer"
                    >
                      PURGE
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </HudCard>
      </div>
    </div>
  );
}
