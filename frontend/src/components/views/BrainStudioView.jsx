import React, { useState, useEffect } from 'react';
import HudCard from '../common/HudCard';
import StatusIndicator from '../common/StatusIndicator';
import EmptyState from '../common/EmptyState';
import { api } from '../../services/api';

export default function BrainStudioView() {
  const [activeTab, setActiveTab] = useState('status'); // 'status' | 'model' | 'training' | 'eval' | 'config' | 'probe'
  const [brainInfo, setBrainInfo] = useState(null);
  const [directiveInput, setDirectiveInput] = useState('Initiate neural matrix diagnostic');
  const [response, setResponse] = useState(null);
  const [isProbing, setIsProbing] = useState(false);

  // Model Configuration State (Placeholders)
  const [temperature, setTemperature] = useState(0.7);
  const [topP, setTopP] = useState(0.9);
  const [maxTokens, setMaxTokens] = useState(2048);
  const [systemPersona, setSystemPersona] = useState('JARVIS MK-VII Tactical');
  const [streamEnabled, setStreamEnabled] = useState(true);
  const [savedConfigMsg, setSavedConfigMsg] = useState(null);

  useEffect(() => {
    api.getBrainInfo()
      .then(setBrainInfo)
      .catch((e) => console.warn('Brain info error', e));
  }, []);

  const handleTestDirective = async (e) => {
    e?.preventDefault();
    if (!directiveInput.trim()) return;

    setIsProbing(true);
    setResponse(null);
    try {
      const res = await api.sendBrainDirective(directiveInput.trim());
      setResponse(res);
    } catch (err) {
      setResponse({ status: 'ERROR', message: err.message });
    } finally {
      setIsProbing(false);
    }
  };

  const handleSaveConfig = () => {
    setSavedConfigMsg('Configuration placeholder saved to local state.');
    setTimeout(() => setSavedConfigMsg(null), 3000);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12 font-mono">
      {/* Real Disconnected State Alert */}
      <div className="p-4 rounded-lg bg-amber-950/20 border border-amber-500/50 backdrop-blur-md flex flex-wrap items-center justify-between gap-4 shadow-[0_0_25px_rgba(255,179,0,0.15)]">
        <div className="flex items-center gap-3">
          <span className="w-3 h-3 rounded-full bg-amber-400 animate-pulse" />
          <div>
            <div className="hud-orbitron text-xs font-bold text-amber-300 tracking-[0.2em] uppercase">
              BRAIN STUDIO: EMPTY INTEGRATION BOUNDARY (DISCONNECTED / STANDBY)
            </div>
            <p className="text-[11px] text-amber-200/70 tracking-wider mt-0.5">
              The AI brain adapter is preserved strictly as an empty integration boundary scaffold. No external AI models, neural weights, or API keys are operating.
            </p>
          </div>
        </div>

        <StatusIndicator status="standby" label="DISCONNECTED" details="STANDBY" />
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-cyan-500/20 pb-3">
        {[
          { id: 'status', label: '1. CONNECTION STATUS' },
          { id: 'model', label: '2. MODEL INFO' },
          { id: 'training', label: '3. TRAINING INFO' },
          { id: 'eval', label: '4. EVALUATION INFO' },
          { id: 'config', label: '5. MODEL CONFIGURATION' },
          { id: 'probe', label: '6. BOUNDARY TEST PROBE' },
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

      {/* TAB 1: BRAIN CONNECTION STATUS */}
      {activeTab === 'status' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <HudCard
              title="BOUNDARY ARCHITECTURE CONTRACT"
              subtitle="BACKEND INTEGRATION BOUNDARY INTERFACE"
              badge="SPEC v2.0"
              badgeVariant="amber"
            >
              <div className="space-y-3 text-xs">
                <div className="p-3 rounded bg-[#011422]/70 border border-cyan-500/20 space-y-1">
                  <div className="text-[10px] text-cyan-500/80">CLASS DEFINITION:</div>
                  <div className="text-cyan-200 font-bold">{brainInfo?.name || 'EmptyBrainAdapterBoundary'}</div>
                  <div className="text-[11px] text-cyan-400/70">
                    {brainInfo?.description || 'Scaffold integration boundary. No AI brain attached.'}
                  </div>
                </div>

                <div className="p-3 rounded bg-[#011422]/70 border border-cyan-500/20 space-y-2">
                  <div className="text-[10px] text-cyan-500/80">CONTRACT SCHEMAS:</div>
                  <div className="text-[11px] text-cyan-300">
                    • <code>BrainDirectiveRequest(directive: str, context: Optional[dict])</code>
                  </div>
                  <div className="text-[11px] text-cyan-300">
                    • <code>BrainDirectiveResponse(status: str, message: str, directive: str)</code>
                  </div>
                </div>

                <div className="flex justify-between items-center text-xs p-2.5 rounded bg-amber-950/20 border border-amber-500/30 text-amber-300">
                  <span>ATTACHED COGNITIVE ENGINE:</span>
                  <span className="font-bold">NONE (BOUNDARY INITIALIZED ONLY)</span>
                </div>
              </div>
            </HudCard>

            <HudCard
              title="FUTURE MODEL PROVIDER SLOTS"
              subtitle="PLUGGABLE COGNITION ADAPTERS (SCAFFOLD ONLY)"
              badge="UNATTACHED"
              badgeVariant="gray"
            >
              <div className="space-y-2.5 text-xs">
                <div className="p-2.5 rounded bg-[#011422]/60 border border-dashed border-cyan-500/30 flex justify-between items-center opacity-70">
                  <div>
                    <div className="text-cyan-200 font-bold">Google Gemini Provider Slot</div>
                    <div className="text-[10px] text-cyan-500/60">Gemini 2.0 Flash / Pro API</div>
                  </div>
                  <span className="text-[9px] px-2 py-0.5 rounded bg-gray-900 border border-gray-600 text-gray-400">UNCONFIGURED</span>
                </div>

                <div className="p-2.5 rounded bg-[#011422]/60 border border-dashed border-cyan-500/30 flex justify-between items-center opacity-70">
                  <div>
                    <div className="text-cyan-200 font-bold">Anthropic Claude Provider Slot</div>
                    <div className="text-[10px] text-cyan-500/60">Claude 3.5 Sonnet Messages API</div>
                  </div>
                  <span className="text-[9px] px-2 py-0.5 rounded bg-gray-900 border border-gray-600 text-gray-400">UNCONFIGURED</span>
                </div>

                <div className="p-2.5 rounded bg-[#011422]/60 border border-dashed border-cyan-500/30 flex justify-between items-center opacity-70">
                  <div>
                    <div className="text-cyan-200 font-bold">Local Open-Weights LLM Slot</div>
                    <div className="text-[10px] text-cyan-500/60">vLLM / Ollama Local Socket</div>
                  </div>
                  <span className="text-[9px] px-2 py-0.5 rounded bg-gray-900 border border-gray-600 text-gray-400">UNCONFIGURED</span>
                </div>
              </div>
            </HudCard>
          </div>
        </div>
      )}

      {/* TAB 2: MODEL INFORMATION (PLACEHOLDERS) */}
      {activeTab === 'model' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <HudCard title="MODEL ARCHITECTURE" subtitle="COGNITIVE BACKBONE" badge="N/A">
            <div className="space-y-2">
              <div className="flex justify-between border-b border-cyan-500/15 pb-1">
                <span className="text-cyan-500/80">FAMILY:</span>
                <span className="text-cyan-200 font-bold">Transformer Decoder (Future)</span>
              </div>
              <div className="flex justify-between border-b border-cyan-500/15 pb-1">
                <span className="text-cyan-500/80">PARAMETER SCALE:</span>
                <span className="text-cyan-200 font-bold">Unassigned (0 B)</span>
              </div>
              <div className="flex justify-between border-b border-cyan-500/15 pb-1">
                <span className="text-cyan-500/80">ATTENTION HEADS:</span>
                <span className="text-cyan-200 font-bold">N/A</span>
              </div>
              <div className="flex justify-between">
                <span className="text-cyan-500/80">QUANTIZATION:</span>
                <span className="text-cyan-300">FP16 / INT4 (Placeholder)</span>
              </div>
            </div>
          </HudCard>

          <HudCard title="TOKEN CONTEXT WINDOW" subtitle="WORKING ATTENTION SPAN" badge="0 TOKENS">
            <div className="space-y-2">
              <div className="flex justify-between border-b border-cyan-500/15 pb-1">
                <span className="text-cyan-500/80">MAX CONTEXT:</span>
                <span className="text-cyan-200 font-bold">128,000 Tokens (Target)</span>
              </div>
              <div className="flex justify-between border-b border-cyan-500/15 pb-1">
                <span className="text-cyan-500/80">ACTIVE PROMPT BUFFER:</span>
                <span className="text-cyan-200 font-bold">0 Tokens</span>
              </div>
              <div className="flex justify-between border-b border-cyan-500/15 pb-1">
                <span className="text-cyan-500/80">CACHE STRATEGY:</span>
                <span className="text-cyan-200 font-bold">KV-Cache (Scaffold)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-cyan-500/80">TOKENIZER SCHEMA:</span>
                <span className="text-cyan-300">Byte-Pair Encoding (BPE)</span>
              </div>
            </div>
          </HudCard>

          <HudCard title="MODALITY RECEPTORS" subtitle="INPUT / OUTPUT CAPABILITIES" badge="UNATTACHED">
            <div className="space-y-2">
              <div className="flex justify-between border-b border-cyan-500/15 pb-1">
                <span className="text-cyan-500/80">TEXT DIRECTIVES:</span>
                <span className="text-cyan-400 font-bold">SUPPORTED (BOUNDARY ONLY)</span>
              </div>
              <div className="flex justify-between border-b border-cyan-500/15 pb-1">
                <span className="text-cyan-500/80">VOICE SYNTHESIS:</span>
                <span className="text-cyan-400 font-bold">READY (SAPI / WEB SPEECH)</span>
              </div>
              <div className="flex justify-between border-b border-cyan-500/15 pb-1">
                <span className="text-cyan-500/80">VISION STREAMING:</span>
                <span className="text-gray-500 font-bold">UNINITIALIZED</span>
              </div>
              <div className="flex justify-between">
                <span className="text-cyan-500/80">TOOL CALLING:</span>
                <span className="text-amber-400 font-bold">ISOLATED VIA EXECUTION ENGINE</span>
              </div>
            </div>
          </HudCard>
        </div>
      )}

      {/* TAB 3: TRAINING INFORMATION (PLACEHOLDERS) */}
      {activeTab === 'training' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <HudCard title="TRAINING CORPUS & DATASETS" subtitle="ADAPTATION SPECIFICATIONS" badge="NO DATA">
              <div className="space-y-2.5">
                <div className="flex justify-between border-b border-cyan-500/15 pb-1">
                  <span className="text-cyan-500/80">DATASET REGISTRY:</span>
                  <span className="text-cyan-200 font-bold">Unassigned</span>
                </div>
                <div className="flex justify-between border-b border-cyan-500/15 pb-1">
                  <span className="text-cyan-500/80">TOKEN COUNT:</span>
                  <span className="text-cyan-200 font-bold">0 Tokens</span>
                </div>
                <div className="flex justify-between border-b border-cyan-500/15 pb-1">
                  <span className="text-cyan-500/80">CHECKPOINT ID:</span>
                  <span className="text-cyan-300 font-mono">v0.0.0-scaffold</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-cyan-500/80">ADAPTER TECHNIQUE:</span>
                  <span className="text-cyan-200 font-bold">LoRA / QLoRA (Placeholder)</span>
                </div>
              </div>
            </HudCard>

            <HudCard title="TRAINING HYPERPARAMETERS" subtitle="OPTIMIZATION CONFIGURATION" badge="INACTIVE">
              <div className="space-y-2.5">
                <div className="flex justify-between border-b border-cyan-500/15 pb-1">
                  <span className="text-cyan-500/80">LEARNING RATE:</span>
                  <span className="text-cyan-200 font-bold">2.0e-5 (Baseline)</span>
                </div>
                <div className="flex justify-between border-b border-cyan-500/15 pb-1">
                  <span className="text-cyan-500/80">BATCH SIZE:</span>
                  <span className="text-cyan-200 font-bold">16 (Target)</span>
                </div>
                <div className="flex justify-between border-b border-cyan-500/15 pb-1">
                  <span className="text-cyan-500/80">EPOCHS:</span>
                  <span className="text-cyan-200 font-bold">0 / 0</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-cyan-500/80">OPTIMIZER:</span>
                  <span className="text-cyan-200 font-bold">AdamW 8-bit (Placeholder)</span>
                </div>
              </div>
            </HudCard>
          </div>

          <HudCard title="TRAINING LOSS CURVE (PLACEHOLDER)" subtitle="GROUND-TRUTH SIMULATION GRAPH" badge="STANDBY">
            <div className="h-44 flex items-center justify-center border border-dashed border-cyan-500/20 rounded bg-[#01101a] relative overflow-hidden">
              <div className="text-center space-y-1 z-10">
                <div className="hud-orbitron text-xs text-cyan-400/80 tracking-widest font-bold">
                  [TRAINING PIPELINE UNATTACHED]
                </div>
                <div className="text-[10px] text-cyan-500/60">
                  Zero neural weight adaptation in progress. Ground-truth reality preserved.
                </div>
              </div>
              <svg className="absolute inset-0 w-full h-full opacity-20" preserveAspectRatio="none" viewBox="0 0 100 100">
                <path d="M 0 80 Q 25 30 50 20 T 100 15" fill="none" stroke="#00f3ff" strokeWidth="2" strokeDasharray="4 4" />
              </svg>
            </div>
          </HudCard>
        </div>
      )}

      {/* TAB 4: EVALUATION INFORMATION (PLACEHOLDERS) */}
      {activeTab === 'eval' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded bg-[#011422] border border-cyan-500/20 text-center space-y-1">
              <div className="text-[10px] text-cyan-500/70">MMLU BENCHMARK</div>
              <div className="text-base font-bold text-cyan-200">N/A</div>
              <div className="text-[9px] text-cyan-500/50">Target: 86.5%</div>
            </div>
            <div className="p-3 rounded bg-[#011422] border border-cyan-500/20 text-center space-y-1">
              <div className="text-[10px] text-cyan-500/70">INFERENCE LATENCY</div>
              <div className="text-base font-bold text-cyan-200">0.0 ms</div>
              <div className="text-[9px] text-cyan-500/50">Boundary Only</div>
            </div>
            <div className="p-3 rounded bg-[#011422] border border-cyan-500/20 text-center space-y-1">
              <div className="text-[10px] text-cyan-500/70">HALLUCINATION RATE</div>
              <div className="text-base font-bold text-cyan-200">0.0%</div>
              <div className="text-[9px] text-cyan-500/50">No AI Generative Output</div>
            </div>
            <div className="p-3 rounded bg-[#011422] border border-cyan-500/20 text-center space-y-1">
              <div className="text-[10px] text-cyan-500/70">SAFETY AUDIT PASS</div>
              <div className="text-base font-bold text-cyan-400">100.0%</div>
              <div className="text-[9px] text-cyan-500/50">Deterministic Boundary</div>
            </div>
          </div>

          <EmptyState
            title="NO MODEL EVALUATION RUNS LOGGED"
            description="Evaluation pipelines are dormant while the AI brain remains an empty architectural boundary."
            icon="🧪"
          />
        </div>
      )}

      {/* TAB 5: MODEL CONFIGURATION (PLACEHOLDERS) */}
      {activeTab === 'config' && (
        <div className="space-y-4">
          {savedConfigMsg && (
            <div className="p-3 rounded bg-cyan-950/60 border border-cyan-400 text-xs text-cyan-200">
              ✓ {savedConfigMsg}
            </div>
          )}

          <HudCard
            title="INFERENCE HYPERPARAMETERS CONFIGURATION"
            subtitle="COGNITIVE GENERATION PARAMETERS (PLACEHOLDERS)"
            badge="LOCAL STATE"
          >
            <div className="space-y-4 text-xs">
              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-cyan-500/80">TEMPERATURE (RANDOMNESS):</span>
                  <span className="text-cyan-300 font-bold">{temperature}</span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="1.5"
                  step="0.05"
                  value={temperature}
                  onChange={(e) => setTemperature(parseFloat(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-cyan-500/80">TOP-P (NUCLEUS SAMPLING):</span>
                  <span className="text-cyan-300 font-bold">{topP}</span>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="1.0"
                  step="0.05"
                  value={topP}
                  onChange={(e) => setTopP(parseFloat(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-cyan-500/80">MAX GENERATION TOKENS:</span>
                  <span className="text-cyan-300 font-bold">{maxTokens} TOKENS</span>
                </div>
                <input
                  type="range"
                  min="256"
                  max="8192"
                  step="256"
                  value={maxTokens}
                  onChange={(e) => setMaxTokens(parseInt(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              <div className="pt-2 border-t border-cyan-500/20">
                <label className="text-[10px] text-cyan-500/80 block mb-1">SYSTEM COGNITIVE PERSONA:</label>
                <select
                  value={systemPersona}
                  onChange={(e) => setSystemPersona(e.target.value)}
                  className="w-full bg-[#011422] border border-cyan-500/40 text-cyan-200 rounded px-2.5 py-1.5 outline-none font-mono text-xs"
                >
                  <option value="JARVIS MK-VII Tactical">JARVIS MK-VII Tactical (Formal, Concise)</option>
                  <option value="Tony Stark Technical Assistant">Stark Industries Assistant (Direct, Analytical)</option>
                  <option value="Zero-Trust Strict Sentinel">Zero-Trust Strict Sentinel (Security-First)</option>
                </select>
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-cyan-400/80">ENABLE REAL-TIME RESPONSE STREAMING:</span>
                <input
                  type="checkbox"
                  checked={streamEnabled}
                  onChange={(e) => setStreamEnabled(e.target.checked)}
                  className="w-4 h-4 accent-cyan-400 cursor-pointer"
                />
              </div>

              <div className="pt-3 flex justify-end">
                <button
                  type="button"
                  onClick={handleSaveConfig}
                  className="px-5 py-2 text-xs hud-orbitron font-bold uppercase tracking-wider text-cyan-200 bg-cyan-950/70 hover:bg-cyan-900 border border-cyan-400/50 rounded transition-all cursor-pointer shadow-[0_0_12px_rgba(0,243,255,0.3)]"
                >
                  SAVE MODEL CONFIGURATION
                </button>
              </div>
            </div>
          </HudCard>
        </div>
      )}

      {/* TAB 6: BOUNDARY DIRECTIVE TEST CONSOLE */}
      {activeTab === 'probe' && (
        <HudCard
          title="BOUNDARY DIRECTIVE TEST CONSOLE"
          subtitle="VERIFY BOUNDARY PASS-THROUGH TO FASTAPI CORE"
          badge="LIVE PROBE"
        >
          <form onSubmit={handleTestDirective} className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={directiveInput}
                onChange={(e) => setDirectiveInput(e.target.value)}
                placeholder="Enter probe directive..."
                className="flex-1 bg-[#011422]/80 border border-cyan-500/40 focus:border-cyan-300 rounded px-3 py-2 text-xs text-cyan-200 font-mono outline-none"
              />
              <button
                type="submit"
                disabled={isProbing}
                className="px-4 py-2 text-xs hud-orbitron font-bold uppercase tracking-wider text-cyan-300 bg-cyan-950/70 hover:bg-cyan-800 border border-cyan-400/40 rounded transition-all cursor-pointer shadow-[0_0_12px_rgba(0,243,255,0.25)]"
              >
                {isProbing ? 'PROBING...' : 'TRANSMIT PROBE'}
              </button>
            </div>

            {response && (
              <div className="mt-3 p-3 rounded bg-[#011422]/90 border border-cyan-400/40 space-y-1">
                <div className="flex justify-between items-center text-[10px] text-cyan-400/70 border-b border-cyan-500/20 pb-1">
                  <span>PROBE STATUS: {response.status}</span>
                  <span>TIMESTAMP: {response.timestamp?.slice(11, 19)} UTC</span>
                </div>
                <div className="text-cyan-200 font-bold text-xs pt-1">
                  {response.message}
                </div>
                {response.metadata && (
                  <div className="text-[10px] text-cyan-500/60 font-mono">
                    METADATA: {JSON.stringify(response.metadata)}
                  </div>
                )}
              </div>
            )}
          </form>
        </HudCard>
      )}
    </div>
  );
}
