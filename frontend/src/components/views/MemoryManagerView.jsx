import React, { useState, useEffect } from 'react';
import HudCard from '../common/HudCard';
import EmptyState from '../common/EmptyState';
import StatusIndicator from '../common/StatusIndicator';
import { api } from '../../services/api';

export default function MemoryManagerView() {
  const [activeTab, setActiveTab] = useState('kv'); // 'kv' | 'history' | 'semantic_hook'
  const [items, setItems] = useState({});
  const [commandHistory, setCommandHistory] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [statusMsg, setStatusMsg] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [storageRes, histRes] = await Promise.all([
        api.listStorage().catch(() => ({ items: {} })),
        api.getCommandHistory(30).catch(() => ({ history: [] })),
      ]);
      setItems(storageRes.items || {});
      setCommandHistory(histRes.history || []);
    } catch (e) {
      console.warn('Memory fetch failed', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSetKey = async (e) => {
    e.preventDefault();
    if (!newKey.trim() || !newValue.trim()) return;

    try {
      await api.setStorageKey(newKey.trim(), newValue.trim());
      setStatusMsg(`Persisted memory record: '${newKey.trim()}'`);
      setNewKey('');
      setNewValue('');
      loadData();
      setTimeout(() => setStatusMsg(null), 3500);
    } catch (err) {
      setStatusMsg(`Error: ${err.message}`);
    }
  };

  const handleDeleteKey = async (key) => {
    try {
      await api.deleteStorageKey(key);
      setStatusMsg(`Purged record: '${key}'`);
      loadData();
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

  const filteredHistory = commandHistory.filter((h) =>
    h.command.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (h.details && h.details.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12 font-mono">
      {/* Header Banner */}
      <div className="p-4 rounded-lg bg-[#021320]/80 border border-cyan-500/40 backdrop-blur-md flex flex-wrap items-center justify-between gap-4 shadow-[0_0_25px_rgba(0,243,255,0.12)]">
        <div>
          <div className="hud-orbitron text-sm font-bold text-cyan-200 tracking-[0.2em] text-glow">
            MEMORY VAULT & EPISODIC STORE
          </div>
          <div className="text-[11px] text-cyan-400/70 tracking-wider">
            STORAGE ENGINE: SQLITE 3 // CROSS-DEVICE MEMORY SCHEMA // NO FAKE VECTOR DB
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-cyan-300 font-bold px-2.5 py-1 rounded bg-cyan-950/60 border border-cyan-400/30">
            TOTAL RECORDS: {allKeys.length}
          </span>
          <button
            onClick={loadData}
            className="px-2.5 py-1 text-[10px] hud-orbitron uppercase tracking-wider text-cyan-300 hover:text-white bg-cyan-950/40 hover:bg-cyan-900 border border-cyan-500/30 rounded transition-all cursor-pointer"
          >
            REFRESH ⟳
          </button>
        </div>
      </div>

      {/* Scope Sub-Navigation & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cyan-500/20 pb-3">
        <div className="flex items-center gap-2">
          {[
            { id: 'kv', label: '1. WORKING KEY-VALUE VAULT' },
            { id: 'history', label: '2. EPISODIC AUDIT HISTORY' },
            { id: 'semantic_hook', label: '3. FUTURE SEMANTIC INTEGRATION' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded text-[11px] hud-orbitron tracking-wider uppercase transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-cyan-500/30 border border-cyan-300 text-white shadow-[0_0_12px_rgba(0,243,255,0.4)]'
                  : 'text-cyan-400/70 hover:text-cyan-200 bg-cyan-950/40 border border-cyan-500/20'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Filter memories..."
          className="bg-[#011422]/80 border border-cyan-500/40 rounded px-3 py-1.5 text-xs text-cyan-200 outline-none w-52 font-mono"
        />
      </div>

      {statusMsg && (
        <div className="p-3 rounded bg-cyan-950/50 border border-cyan-400 text-xs text-cyan-200">
          ✓ {statusMsg}
        </div>
      )}

      {/* TAB 1: KEY-VALUE WORKING MEMORY */}
      {activeTab === 'kv' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Insert Record Form */}
          <HudCard
            title="INSERT MEMORY SNAPSHOT"
            subtitle="PERSIST GROUND-TRUTH RECORD"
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
                  placeholder="e.g. user_callsign, pilot_profile..."
                  className="w-full bg-[#011422]/80 border border-cyan-500/40 focus:border-cyan-300 rounded px-3 py-1.5 text-xs text-cyan-200 font-mono outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] text-cyan-500/80 block mb-1">RECORD VALUE:</label>
                <textarea
                  value={newValue}
                  onChange={(e) => setNewValue(e.target.value)}
                  placeholder="Enter JSON, text, or configuration..."
                  rows={3}
                  className="w-full bg-[#011422]/80 border border-cyan-500/40 focus:border-cyan-300 rounded px-3 py-1.5 text-xs text-cyan-200 font-mono outline-none resize-none"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 text-xs hud-orbitron font-bold uppercase tracking-wider text-cyan-300 bg-cyan-950/70 hover:bg-cyan-800 border border-cyan-400/40 rounded transition-all cursor-pointer shadow-[0_0_12px_rgba(0,243,255,0.2)]"
              >
                SAVE TO SQLITE VAULT
              </button>
            </form>
          </HudCard>

          {/* Vault Table & Filter */}
          <HudCard
            title="ACTIVE KEY-VALUE VAULT"
            subtitle="INDEXED SQLITE PERSISTENT MEMORY"
            badge={`${filteredKeys.length} ENTRIES`}
            className="lg:col-span-2"
          >
            {filteredKeys.length === 0 ? (
              <EmptyState
                title={searchTerm ? 'NO RECORDS MATCH FILTER' : 'MEMORY VAULT EMPTY'}
                description={
                  searchTerm
                    ? `No memory keys match query '${searchTerm}'.`
                    : 'No memory items stored yet. Insert a key-value record to the left.'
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
      )}

      {/* TAB 2: EPISODIC / CONVERSATION HISTORY */}
      {activeTab === 'history' && (
        <HudCard
          title="EPISODIC EXECUTION HISTORY"
          subtitle="COMMAND TURN AUDIT TRAIL"
          badge={`${filteredHistory.length} TURNS`}
        >
          {filteredHistory.length === 0 ? (
            <EmptyState
              title="NO EPISODIC TURNS FOUND"
              description="No historical interaction turns recorded in this session."
              icon="📜"
            />
          ) : (
            <div className="overflow-x-auto max-h-[400px]">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-cyan-500/30 text-[10px] text-cyan-500/70 uppercase">
                    <th className="py-2 px-3">TIMESTAMP</th>
                    <th className="py-2 px-3">DIRECTIVE</th>
                    <th className="py-2 px-3">STATUS</th>
                    <th className="py-2 px-3">DETAILS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cyan-500/15">
                  {filteredHistory.map((item) => (
                    <tr key={item.id} className="hover:bg-cyan-950/20">
                      <td className="py-2 px-3 text-cyan-500/80 font-mono text-[11px]">
                        {item.timestamp?.slice(11, 19)}
                      </td>
                      <td className="py-2 px-3 font-bold text-cyan-200">
                        {item.command}
                      </td>
                      <td className="py-2 px-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            item.success ? 'text-emerald-300 bg-emerald-950/40 border border-emerald-500/30' : 'text-red-300 bg-red-950/40 border border-red-500/30'
                          }`}
                        >
                          {item.success ? 'SUCCESS' : 'FAILED'}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-cyan-400/70 text-[11px] truncate max-w-[280px]">
                        {item.details || 'Turn completed'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </HudCard>
      )}

      {/* TAB 3: FUTURE SEMANTIC INTEGRATION HOOKS */}
      {activeTab === 'semantic_hook' && (
        <div className="space-y-4">
          <div className="p-4 rounded-lg bg-cyan-950/20 border border-cyan-500/30 text-xs space-y-2">
            <div className="hud-orbitron text-xs font-bold text-cyan-300 tracking-wider">
              FUTURE SEMANTIC & VECTOR MEMORY INTEGRATION CONTRACT (SCAFFOLD)
            </div>
            <p className="text-cyan-400/80 leading-relaxed">
              In accordance with project constraints, AI vector databases (e.g. ChromaDB, FAISS, Pinecone) and automated semantic memory reasoning are explicitly not implemented. This interface shell defines the future schema contract boundaries without fabricating artificial embeddings.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <HudCard title="VECTOR STORE STATUS" subtitle="EMBEDDINGS ENGINE" badge="UNATTACHED" badgeVariant="gray">
              <div className="space-y-2">
                <div className="text-cyan-500/70 text-[10px]">CURRENT VECTOR PIPELINE:</div>
                <div className="text-amber-300 font-bold">NONE (RULE: NO FAKE VECTOR DB)</div>
                <div className="text-[11px] text-cyan-400/60 pt-2 border-t border-cyan-500/20">
                  Target: 768-dim embeddings via local ONNX runtime.
                </div>
              </div>
            </HudCard>

            <HudCard title="CROSS-DEVICE DELTA SYNC" subtitle="SQLITE SYNC PROTOCOL" badge="PHASE 5 READY">
              <div className="space-y-2">
                <div className="text-cyan-500/70 text-[10px]">ENDPOINT:</div>
                <div className="text-cyan-200 font-bold">POST /api/sync</div>
                <div className="text-[11px] text-cyan-400/60 pt-2 border-t border-cyan-500/20">
                  Synchronizes user-approved memory state across Android and Windows.
                </div>
              </div>
            </HudCard>

            <HudCard title="MEMORY RETENTION POLICY" subtitle="LIFECYCLE RULES" badge="DETERMINISTIC">
              <div className="space-y-2">
                <div className="text-cyan-500/70 text-[10px]">STORAGE ENGINE:</div>
                <div className="text-cyan-200 font-bold">Local SQLite 3 ACID Store</div>
                <div className="text-[11px] text-cyan-400/60 pt-2 border-t border-cyan-500/20">
                  Manual user deletion or permanent key-value persistence.
                </div>
              </div>
            </HudCard>
          </div>
        </div>
      )}
    </div>
  );
}
