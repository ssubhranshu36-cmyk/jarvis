import React, { useState, useEffect } from 'react';
import HudCard from '../common/HudCard';
import StatusIndicator from '../common/StatusIndicator';
import { api } from '../../services/api';

export default function BrainStudioView() {
  const [brainInfo, setBrainInfo] = useState(null);
  const [directiveInput, setDirectiveInput] = useState('Initiate neural matrix diagnostic');
  const [response, setResponse] = useState(null);
  const [isProbing, setIsProbing] = useState(false);

  useEffect(() => {
    api.getBrainInfo()
      .then(setBrainInfo)
      .catch((e) => console.warn('Brain info error', e));
  }, []);

  const handleTestDirective = async (e) => {
    e.preventDefault();
    if (!directiveInput.trim()) return;

    setIsProbing(true);
    setResponse(null);
    try {
      const res = await api.sendBrainDirective(directiveInput.trim());
      setResponse(res);
    } catch (err) {
      setResponse({ status: 'ERROR', error: err.message });
    } finally {
      setIsProbing(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12 font-mono">
      {/* Real Disconnected State Alert */}
      <div className="p-4 rounded-lg bg-amber-950/20 border border-amber-500/50 backdrop-blur-md flex items-center justify-between gap-4 shadow-[0_0_25px_rgba(255,179,0,0.15)]">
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

      {/* Grid: Boundary Specs & Provider Slots */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Boundary Specification Card */}
        <HudCard
          title="BOUNDARY ARCHITECTURE CONTRACT"
          subtitle="BACKEND INTEGRATION BOUNDARY INTERFACE"
          badge="SPEC v2.0"
          badgeVariant="amber"
        >
          <div className="space-y-3 text-xs">
            <div className="p-3 rounded bg-[#011422]/70 border border-cyan-500/20 space-y-1">
              <div className="text-[10px] text-cyan-500/80">CLASS DEFINITION:</div>
              <div className="text-cyan-200 font-bold">{brainInfo?.class_name || 'EmptyBrainAdapterBoundary'}</div>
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
                • <code>BrainDirectiveResponse(status: str, boundary_ready: bool, message: str)</code>
              </div>
            </div>

            <div className="flex justify-between items-center text-xs p-2 rounded bg-amber-950/20 border border-amber-500/30 text-amber-300">
              <span>CONNECTED ADAPTER:</span>
              <span className="font-bold">NONE (BOUNDARY INITIALIZED ONLY)</span>
            </div>
          </div>
        </HudCard>

        {/* Future Provider Slots Scaffold */}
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

      {/* Interactive Boundary Probe Console */}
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
                <span>BOUNDARY READY: {String(response.boundary_ready)}</span>
              </div>
              <div className="text-cyan-200 font-bold text-xs pt-1">
                {response.message}
              </div>
              {response.details && (
                <div className="text-[10px] text-cyan-500/60 font-mono">
                  DETAILS: {JSON.stringify(response.details)}
                </div>
              )}
            </div>
          )}
        </form>
      </HudCard>
    </div>
  );
}
