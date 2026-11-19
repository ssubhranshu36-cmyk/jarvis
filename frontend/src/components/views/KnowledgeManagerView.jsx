import React, { useState } from 'react';
import HudCard from '../common/HudCard';
import EmptyState from '../common/EmptyState';
import StatusIndicator from '../common/StatusIndicator';
import { api } from '../../services/api';

export default function KnowledgeManagerView() {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [docContent, setDocContent] = useState(null);
  const [isLoadingDoc, setIsLoadingDoc] = useState(false);
  const [ingestNotice, setIngestNotice] = useState(null);

  // Ground-truth verified local repository knowledge documents
  const initialDocuments = [
    {
      id: 'doc-1',
      title: 'PROJECT_RULES.md',
      category: 'SYSTEM PROTOCOLS',
      path: 'PROJECT_RULES.md',
      fullPath: 'c:\\Users\\MSI PC\\jarvis\\PROJECT_RULES.md',
      size: '9.4 KB',
      status: 'VERIFIED',
      summary: 'Absolute system constraints: Android preservation, zero fake metrics, Stitch UI source of truth.',
    },
    {
      id: 'doc-2',
      title: 'GSD-STYLE.md',
      category: 'TACTICAL MANUALS',
      path: 'GSD-STYLE.md',
      fullPath: 'c:\\Users\\MSI PC\\jarvis\\GSD-STYLE.md',
      size: '6.9 KB',
      status: 'VERIFIED',
      summary: 'Execution guidelines, atomic plan commits, and empirical verification protocol.',
    },
    {
      id: 'doc-3',
      title: 'README.md',
      category: 'ARCHITECTURE',
      path: 'README.md',
      fullPath: 'c:\\Users\\MSI PC\\jarvis\\README.md',
      size: '15.4 KB',
      status: 'VERIFIED',
      summary: 'Complete JARVIS MK-VII cross-device system architecture and module specifications.',
    },
    {
      id: 'doc-4',
      title: 'STITCH_SPEC_16724869183640993155',
      category: 'UI DESIGN',
      path: 'web/index.html',
      fullPath: 'c:\\Users\\MSI PC\\jarvis\\web\\index.html',
      size: '43.0 KB',
      status: 'VERIFIED',
      summary: 'Google Stitch single-source-of-truth export for Iron Man holographic HUD interface.',
    },
    {
      id: 'doc-5',
      title: 'FASTAPI_APP_CORE.py',
      category: 'API SPECS',
      path: 'backend/app.py',
      fullPath: 'c:\\Users\\MSI PC\\jarvis\\backend\\app.py',
      size: '12.8 KB',
      status: 'VERIFIED',
      summary: 'FastAPI REST API router, telemetry WebSockets, and modular service integration registry.',
    },
    {
      id: 'doc-6',
      title: 'EXECUTION_ENGINE_SPEC.py',
      category: 'API SPECS',
      path: 'backend/modules/execution_engine.py',
      fullPath: 'c:\\Users\\MSI PC\\jarvis\\backend\\modules\\execution_engine.py',
      size: '22.0 KB',
      status: 'VERIFIED',
      summary: 'Local execution engine allowlist, boundary verification, and confirmation guard protocol.',
    },
  ];

  const filteredDocs = initialDocuments.filter((doc) => {
    const matchesCat = activeCategory === 'ALL' || doc.category === activeCategory;
    const matchesSearch =
      doc.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.summary.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.path.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const handleViewDocument = async (doc) => {
    setSelectedDoc(doc);
    setIsLoadingDoc(true);
    setDocContent(null);

    try {
      // Use execution engine's safe read_file action
      const res = await api.executeAction({
        action: 'READ_FILE',
        params: { path: doc.path },
      });
      setDocContent(res.content);
    } catch (err) {
      setDocContent(`[NOTICE: File preview unavailable via API: ${err.message}]`);
    } finally {
      setIsLoadingDoc(false);
    }
  };

  const handleIngestClick = () => {
    setIngestNotice('Document Ingestion Pipeline is an unattached future integration point.');
    setTimeout(() => setIngestNotice(null), 3500);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12 font-mono">
      {/* Header Banner */}
      <div className="p-4 rounded-lg bg-[#021320]/80 border border-cyan-500/40 backdrop-blur-md flex flex-wrap items-center justify-between gap-4 shadow-[0_0_25px_rgba(0,243,255,0.12)]">
        <div>
          <div className="hud-orbitron text-sm font-bold text-cyan-200 tracking-[0.2em] text-glow">
            LOCAL KNOWLEDGE REPOSITORY & DOCUMENT INDEX
          </div>
          <div className="text-[11px] text-cyan-400/70 tracking-wider">
            STORAGE MODE: DIRECT FILESYSTEM CORPUS // NO FAKE EMBEDDINGS OR SYNTHETIC RAG
          </div>
        </div>

        <div className="flex items-center gap-3">
          <StatusIndicator status="online" label={`${initialDocuments.length} MANUALS INDEXED`} />
          <button
            onClick={handleIngestClick}
            className="px-3 py-1 text-[10px] hud-orbitron uppercase tracking-wider text-cyan-300 hover:text-white bg-cyan-950/40 hover:bg-cyan-900 border border-cyan-500/30 rounded transition-all cursor-pointer"
          >
            + INGEST HOOK
          </button>
        </div>
      </div>

      {ingestNotice && (
        <div className="p-3 rounded bg-amber-950/40 border border-amber-500/50 text-xs text-amber-200">
          ℹ️ {ingestNotice}
        </div>
      )}

      {/* Filter and Category Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {['ALL', 'SYSTEM PROTOCOLS', 'TACTICAL MANUALS', 'ARCHITECTURE', 'UI DESIGN', 'API SPECS'].map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-2.5 py-1 rounded text-[10px] hud-orbitron tracking-wider uppercase transition-all cursor-pointer ${
                activeCategory === cat
                  ? 'bg-cyan-500/30 border border-cyan-300 text-white shadow-[0_0_10px_rgba(0,243,255,0.5)]'
                  : 'text-cyan-400/70 hover:text-cyan-200 bg-cyan-950/40 border border-cyan-500/20'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Filter knowledge..."
          className="bg-[#011422]/80 border border-cyan-500/40 rounded px-3 py-1.5 text-xs text-cyan-200 outline-none w-56 font-mono"
        />
      </div>

      {/* Main Grid: Document Cards and Document Content Display */}
      <div className={`grid grid-cols-1 ${selectedDoc ? 'lg:grid-cols-2' : ''} gap-4`}>
        {/* Document Cards */}
        {filteredDocs.length === 0 ? (
          <div className="col-span-full">
            <EmptyState
              title="NO KNOWLEDGE DOCUMENTS MATCHED"
              description={`No indexed files match category '${activeCategory}' and query '${searchTerm}'.`}
              icon="📚"
              actionLabel="RESET FILTER"
              onAction={() => {
                setActiveCategory('ALL');
                setSearchTerm('');
              }}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
            {filteredDocs.map((doc) => {
              const isSelected = selectedDoc?.id === doc.id;
              return (
                <HudCard
                  key={doc.id}
                  title={doc.title}
                  subtitle={doc.category}
                  badge={doc.size}
                  className={isSelected ? 'border-cyan-300 shadow-[0_0_15px_rgba(0,243,255,0.3)]' : ''}
                >
                  <div className="space-y-3 text-xs">
                    <p className="text-cyan-300/90 leading-relaxed text-[11px]">
                      {doc.summary}
                    </p>
                    <div className="pt-2 border-t border-cyan-500/20 flex justify-between items-center text-[10px] text-cyan-500/70 font-mono">
                      <span className="truncate max-w-[180px]">{doc.path}</span>
                      <button
                        onClick={() => handleViewDocument(doc)}
                        className="px-2 py-0.5 rounded text-[10px] hud-orbitron bg-cyan-950/60 hover:bg-cyan-800 border border-cyan-400/40 text-cyan-200 cursor-pointer"
                      >
                        VIEW DOC 👁
                      </button>
                    </div>
                  </div>
                </HudCard>
              );
            })}
          </div>
        )}

        {/* Selected Document Full Display Panel */}
        {selectedDoc && (
          <div className="p-4 rounded-lg bg-[#01101a]/95 border border-cyan-500/40 backdrop-blur-md flex flex-col max-h-[560px] shadow-[0_0_20px_rgba(0,243,255,0.15)]">
            <div className="flex justify-between items-center border-b border-cyan-500/30 pb-2 mb-3">
              <div>
                <div className="hud-orbitron text-xs font-bold text-cyan-200">
                  {selectedDoc.title}
                </div>
                <div className="text-[10px] text-cyan-500/70 font-mono">
                  {selectedDoc.fullPath} ({selectedDoc.size})
                </div>
              </div>
              <button
                onClick={() => {
                  setSelectedDoc(null);
                  setDocContent(null);
                }}
                className="px-2 py-1 text-[10px] text-cyan-400 hover:text-white rounded bg-cyan-950 border border-cyan-500/30 cursor-pointer"
              >
                ✕ CLOSE
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              {isLoadingDoc ? (
                <div className="p-8 text-center text-cyan-500 text-xs">
                  Reading document stream...
                </div>
              ) : (
                <pre className="text-[10px] text-cyan-300/90 font-mono whitespace-pre-wrap leading-relaxed bg-[#000d16] p-3 rounded border border-cyan-500/20">
                  {docContent}
                </pre>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Future Integration Points Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <HudCard
          title="VECTOR EMBEDDINGS & RAG STATUS"
          subtitle="FUTURE COGNITIVE RETRIEVAL PIPELINE"
          badge="UNATTACHED"
          badgeVariant="gray"
        >
          <div className="space-y-2 text-xs">
            <div className="flex justify-between border-b border-cyan-500/15 pb-1">
              <span className="text-cyan-500/80">RAG REASONING PIPELINE:</span>
              <span className="text-amber-400 font-bold">DORMANT (NO FAKE EMBEDDINGS)</span>
            </div>
            <div className="flex justify-between border-b border-cyan-500/15 pb-1">
              <span className="text-cyan-500/80">INDEXING STATUS:</span>
              <span className="text-cyan-200 font-bold">Direct Filesystem Source Only</span>
            </div>
            <p className="text-[11px] text-cyan-400/60 pt-1">
              Strict project rule adherence: No artificial neural embeddings or simulated knowledge graph loops while AI brain remains scaffolded.
            </p>
          </div>
        </HudCard>

        <HudCard
          title="CORPUS INGESTION & EXPORT HOOKS"
          subtitle="DATA LIFECYCLE MANAGEMENT"
          badge="SCAFFOLD"
        >
          <div className="space-y-2 text-xs">
            <div className="flex justify-between border-b border-cyan-500/15 pb-1">
              <span className="text-cyan-500/80">APPROVED FILE EXTENSIONS:</span>
              <span className="text-cyan-300 font-bold">.md, .txt, .json, .py, .html</span>
            </div>
            <div className="flex justify-between border-b border-cyan-500/15 pb-1">
              <span className="text-cyan-500/80">INGESTION BOUNDARY:</span>
              <span className="text-cyan-200 font-bold">Confined to Workspace Root</span>
            </div>
            <p className="text-[11px] text-cyan-400/60 pt-1">
              Export schema ready for future vector indexing once cognitive engine is formally attached.
            </p>
          </div>
        </HudCard>
      </div>
    </div>
  );
}
