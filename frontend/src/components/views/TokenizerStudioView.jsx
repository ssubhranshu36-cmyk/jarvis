import React, { useState, useEffect } from 'react';

export default function TokenizerStudioView() {
  const [status, setStatus] = useState(null);
  const [testInput, setTestInput] = useState('JARVIS neural matrix initialized. All systems nominal.');
  const [testOutput, setTestOutput] = useState(null);
  const [vocabTokens, setVocabTokens] = useState([]);
  const [vocabOffset, setVocabOffset] = useState(0);
  const [vocabTotal, setVocabTotal] = useState(0);
  const [toast, setToast] = useState(null);

  const showNotification = (msg, type = 'info') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadStatus = async () => {
    try {
      const res = await fetch('/brain-api/tokenizer/status').catch(() => null);
      if (res && res.ok) {
        const data = await res.json();
        setStatus(data);
      } else {
        setStatus({
          status: 'UNINITIALIZED',
          model_type: 'BPE',
          target_vocab_size: 32000,
          actual_vocab_size: 0,
          special_tokens: {
            unk_token: '<unk>',
            bos_token: '<s>',
            eos_token: '</s>',
            pad_token: '<pad>',
            mask_token: '<mask_id>',
            system_token: '<|system|>',
            user_token: '<|user|>',
            assistant_token: '<|assistant|>',
            thought_token: '<|thought|>',
          },
        });
      }
    } catch (e) {
      console.warn(e);
    }
  };

  const loadVocab = async (offset = 0) => {
    try {
      const res = await fetch(`/brain-api/tokenizer/vocab?limit=50&offset=${offset}`).catch(() => null);
      if (res && res.ok) {
        const data = await res.json();
        setVocabTokens(data.tokens || []);
        setVocabTotal(data.total || 0);
        setVocabOffset(offset);
      }
    } catch (e) {
      console.warn(e);
    }
  };

  useEffect(() => {
    loadStatus();
    loadVocab(0);
  }, []);

  const handleTestEncode = async () => {
    if (!testInput.trim()) return;
    try {
      const res = await fetch('/brain-api/tokenizer/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: testInput }),
      });
      if (res.ok) {
        const data = await res.json();
        setTestOutput(data);
      }
    } catch (e) {
      showNotification(`Encode error: ${e.message}`, 'error');
    }
  };

  const handleInitBase = async () => {
    if (!window.confirm('Initialize base vocabulary from scratch? (ASCII bytes + special tokens, zero external downloads)')) return;
    try {
      const res = await fetch('/brain-api/tokenizer/initialize', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        showNotification(data.message, 'success');
        loadStatus();
        loadVocab(0);
      }
    } catch (e) {
      showNotification(`Initialization failed: ${e.message}`, 'error');
    }
  };

  return (
    <div className="w-full h-full flex flex-col p-6 overflow-y-auto font-mono select-none text-slate-200">
      {toast && (
        <div className={`fixed top-4 right-8 z-50 px-4 py-2 rounded-lg text-xs font-semibold shadow-lg backdrop-blur-md border ${
          toast.type === 'success' ? 'bg-emerald-950/90 text-emerald-300 border-emerald-500/40' : 'bg-cyan-950/90 text-cyan-300 border-cyan-500/40'
        }`}>
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-cyan-500/20 mb-6">
        <div>
          <h1 className="font-orbitron text-xl font-bold text-white tracking-widest text-glow">
            TOKENIZER STUDIO
          </h1>
          <p className="text-xs text-slate-400 mt-1 font-sans">
            Configure BPE tokenization, inspect vocabulary tables, and test live encoding/decoding.
          </p>
        </div>
        <button
          onClick={handleInitBase}
          className="px-4 py-2 rounded-lg bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-400/50 hover:border-cyan-300 text-xs font-orbitron font-semibold text-cyan-200 tracking-wider cursor-pointer shadow-[0_0_12px_rgba(0,240,255,0.2)]"
        >
          Initialize Base Vocabulary
        </button>
      </div>

      {/* Grid: Status & Special Tokens */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {/* Status Card */}
        <div className="bg-[#090e18]/85 backdrop-blur-xl border border-cyan-500/20 rounded-xl p-4 shadow-[0_10px_35px_rgba(0,0,0,0.6)]">
          <h3 className="font-orbitron text-xs font-bold text-white uppercase tracking-wider pb-2 border-b border-cyan-500/20 mb-3">
            Configuration
          </h3>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Model Type</span>
              <span className="text-cyan-300 font-bold">{status?.model_type || 'BPE'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Target Vocab Size</span>
              <span className="text-white">{(status?.target_vocab_size || 32000).toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Actual Vocab Size</span>
              <span className="text-cyan-400 font-bold">{(status?.actual_vocab_size || 0).toLocaleString()}</span>
            </div>
            <div className="flex justify-between items-center pt-2 border-t border-cyan-500/10">
              <span className="text-slate-400">Status</span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                status?.status === 'TRAINED' ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/40' : 'bg-amber-950/80 text-amber-300 border border-amber-500/40'
              }`}>
                {status?.status || 'UNINITIALIZED'}
              </span>
            </div>
          </div>
        </div>

        {/* Special Tokens Table */}
        <div className="md:col-span-2 bg-[#090e18]/85 backdrop-blur-xl border border-cyan-500/20 rounded-xl p-4 shadow-[0_10px_35px_rgba(0,0,0,0.6)]">
          <h3 className="font-orbitron text-xs font-bold text-white uppercase tracking-wider pb-2 border-b border-cyan-500/20 mb-3">
            Special Role Tokens
          </h3>
          <div className="grid grid-cols-3 gap-2 text-xs">
            {Object.entries(status?.special_tokens || {}).map(([key, val]) => (
              <div key={key} className="p-2 rounded bg-[#060a12]/70 border border-cyan-500/15 flex flex-col">
                <span className="text-[10px] text-slate-500 uppercase">{key.replace('_token', '')}</span>
                <code className="text-cyan-300 text-xs font-bold mt-0.5">{val}</code>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Live Interactive Playground */}
      <div className="bg-[#090e18]/85 backdrop-blur-xl border border-cyan-500/20 rounded-xl p-4 shadow-[0_10px_35px_rgba(0,0,0,0.6)] mb-6">
        <h3 className="font-orbitron text-xs font-bold text-white uppercase tracking-wider mb-2">
          Interactive Tokenizer Playground
        </h3>
        <div className="flex gap-2 mb-3">
          <input
            type="text"
            value={testInput}
            onChange={(e) => setTestInput(e.target.value)}
            className="flex-1 bg-[#05080e] border border-cyan-500/30 rounded px-3 py-2 text-xs text-white outline-none focus:border-cyan-400 font-mono"
            placeholder="Type text to tokenize..."
          />
          <button
            onClick={handleTestEncode}
            className="px-4 py-2 rounded bg-cyan-500/25 border border-cyan-400 text-cyan-100 text-xs hover:bg-cyan-500/40 cursor-pointer"
          >
            Encode / Decode
          </button>
        </div>

        {testOutput && (
          <div className="p-3 bg-[#05080e] border border-cyan-500/20 rounded text-xs space-y-2">
            <div className="flex justify-between text-slate-400 text-[11px]">
              <span>Token Count: <strong className="text-cyan-300">{testOutput.token_count}</strong></span>
              <span>Mode: <strong className="text-cyan-300">{testOutput.mode}</strong></span>
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pt-1">
              {testOutput.tokens?.map((tok, i) => (
                <span key={i} className="px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/30 text-cyan-200 text-[11px]">
                  {tok}
                </span>
              ))}
            </div>
            <div className="text-[10px] text-slate-500 font-mono truncate">
              IDs: {JSON.stringify(testOutput.token_ids)}
            </div>
          </div>
        )}
      </div>

      {/* Vocabulary Browser */}
      <div className="bg-[#090e18]/85 backdrop-blur-xl border border-cyan-500/20 rounded-xl p-4 shadow-[0_10px_35px_rgba(0,0,0,0.6)]">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-orbitron text-xs font-bold text-white uppercase tracking-wider">
            Vocabulary Browser
          </h3>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>{vocabOffset} - {Math.min(vocabOffset + 50, vocabTotal)} of {vocabTotal}</span>
            <button
              disabled={vocabOffset <= 0}
              onClick={() => loadVocab(Math.max(0, vocabOffset - 50))}
              className="px-2 py-1 rounded bg-cyan-950/50 border border-cyan-500/30 text-cyan-300 disabled:opacity-30 cursor-pointer"
            >
              ←
            </button>
            <button
              disabled={vocabOffset + 50 >= vocabTotal}
              onClick={() => loadVocab(vocabOffset + 50)}
              className="px-2 py-1 rounded bg-cyan-950/50 border border-cyan-500/30 text-cyan-300 disabled:opacity-30 cursor-pointer"
            >
              →
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-2 max-h-60 overflow-y-auto">
          {vocabTokens.length === 0 ? (
            <div className="col-span-5 text-center text-slate-500 py-6">
              Vocabulary uninitialized. Click "Initialize Base Vocabulary" to generate foundation tokens.
            </div>
          ) : (
            vocabTokens.map((item) => (
              <div key={item.id} className="p-2 rounded bg-[#060a12]/70 border border-cyan-500/10 flex justify-between text-xs">
                <span className="text-cyan-400/80 font-mono">{item.id}</span>
                <code className="text-white truncate max-w-[100px]">{item.token}</code>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
