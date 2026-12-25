import React, { useState, useEffect } from 'react';
import { IconDatabase, IconUpload, IconTrash, IconSearch, IconRefresh } from './Icons';

const CATEGORIES = [
  'pretraining', 'instruction', 'conversations', 
  'programming', 'evaluation', 'raw', 'processed'
];

export default function DatasetManager() {
  const [activeCategory, setActiveCategory] = useState('pretraining');
  const [datasets, setDatasets] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [sampleContent, setSampleContent] = useState(null);
  const [loading, setLoading] = useState(false);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadStatus, setUploadStatus] = useState('');

  const fetchDatasets = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/datasets?category=${activeCategory}`);
      const data = await res.json();
      setDatasets(data.files || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDatasets();
    setSelectedFile(null);
    setSampleContent(null);
  }, [activeCategory]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!uploadFile) return;

    const formData = new FormData();
    formData.append('file', uploadFile);

    try {
      setUploadStatus('Uploading...');
      const res = await fetch(`/api/datasets/upload?category=${activeCategory}`, {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (res.ok) {
        setUploadStatus('Upload successful!');
        setUploadFile(null);
        fetchDatasets();
      } else {
        setUploadStatus(`Error: ${data.detail || 'Upload failed'}`);
      }
    } catch (err) {
      setUploadStatus(`Error: ${err.message}`);
    }
  };

  const handleInspect = async (fileName) => {
    try {
      setSelectedFile(fileName);
      const res = await fetch(`/api/datasets/inspect?category=${activeCategory}&filename=${encodeURIComponent(fileName)}`);
      const data = await res.json();
      setSampleContent(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (fileName) => {
    if (!window.confirm(`Delete ${fileName} from ${activeCategory}?`)) return;
    try {
      const res = await fetch(`/api/datasets?category=${activeCategory}&filename=${encodeURIComponent(fileName)}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        fetchDatasets();
        if (selectedFile === fileName) {
          setSelectedFile(null);
          setSampleContent(null);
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
            Dataset Repository & Manager
          </h1>
          <p className="text-xs font-mono text-slate-400">
            Manual ingestion only across 7 isolated categories. Zero auto-downloads.
          </p>
        </div>
        <button onClick={fetchDatasets} className="btn-cyan flex items-center gap-1.5 text-xs">
          <IconRefresh size={14} /> Refresh Catalog
        </button>
      </div>

      {/* Category Tabs */}
      <div className="flex gap-2 border-b border-[#16243b] pb-2 overflow-x-auto">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`px-3 py-1.5 rounded-md font-mono text-xs uppercase tracking-wider transition-all ${
              activeCategory === cat
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400 font-bold'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: File Browser & Uploader */}
        <div className="lg:col-span-2 space-y-4">
          {/* Uploader Card */}
          <div className="tech-card p-4 rounded-lg space-y-3">
            <h2 className="text-sm font-tech font-bold text-slate-200 uppercase flex items-center gap-2">
              <IconUpload size={16} className="text-cyan-400" /> Upload Dataset File to [{activeCategory}]
            </h2>
            <form onSubmit={handleUpload} className="flex items-center gap-3">
              <input
                type="file"
                accept=".txt,.json,.jsonl,.csv"
                onChange={(e) => setUploadFile(e.target.files[0])}
                className="text-xs font-mono text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-mono file:bg-cyan-500/20 file:text-cyan-300 hover:file:bg-cyan-500/30 cursor-pointer"
              />
              <button 
                type="submit" 
                disabled={!uploadFile}
                className="btn-cyan text-xs disabled:opacity-50"
              >
                Upload File
              </button>
            </form>
            {uploadStatus && (
              <div className="text-[11px] font-mono text-cyan-400">{uploadStatus}</div>
            )}
          </div>

          {/* Dataset Table */}
          <div className="tech-card rounded-lg overflow-hidden">
            <div className="p-3 border-b border-[#16243b] bg-slate-900/40 text-xs font-mono text-slate-400 flex justify-between items-center">
              <span>AVAILABLE FILES ({datasets.length})</span>
              <span>FORMAT: JSON, JSONL, TXT, CSV</span>
            </div>

            {loading ? (
              <div className="p-8 text-center text-xs font-mono text-slate-400">Loading catalog...</div>
            ) : datasets.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <IconDatabase size={24} className="mx-auto text-slate-600" />
                <div className="text-xs font-mono text-slate-400">No files in datasets/{activeCategory}/.</div>
                <div className="text-[11px] font-mono text-slate-500">Upload a dataset above to begin training or evaluation.</div>
              </div>
            ) : (
              <div className="divide-y divide-[#16243b]">
                {datasets.map((file) => (
                  <div key={file.name} className="p-3.5 flex items-center justify-between hover:bg-slate-800/30 transition-colors">
                    <div>
                      <div className="font-mono text-xs text-slate-200 font-semibold">{file.name}</div>
                      <div className="text-[11px] font-mono text-slate-400">
                        Size: <span className="text-slate-300">{file.size_mb} MB</span> | Est. Tokens: <span className="text-slate-300">{file.estimated_tokens?.toLocaleString() || 'N/A'}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleInspect(file.name)}
                        className="px-2.5 py-1 text-xs font-mono rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700"
                      >
                        Inspect
                      </button>
                      <button
                        onClick={() => handleDelete(file.name)}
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
        </div>

        {/* Right Col: Sample Inspector */}
        <div className="tech-card p-4 rounded-lg space-y-3">
          <h2 className="text-sm font-tech font-bold text-slate-200 uppercase flex items-center justify-between border-b border-[#16243b] pb-2">
            <span>Sample Inspector</span>
            <span className="text-[10px] font-mono text-cyan-400">
              {selectedFile || 'Select a file'}
            </span>
          </h2>

          {sampleContent ? (
            <div className="space-y-3">
              <div className="text-xs font-mono space-y-1 text-slate-300">
                <div>Format: <span className="text-cyan-300 font-bold">{sampleContent.format}</span></div>
                <div>Line Count: <span className="text-slate-200">{sampleContent.line_count}</span></div>
                <div>Bytes: <span className="text-slate-200">{sampleContent.size_bytes}</span></div>
              </div>

              <div className="border border-[#16243b] rounded bg-[#05080f] p-3 text-xs font-mono max-h-96 overflow-y-auto">
                <pre className="whitespace-pre-wrap text-slate-300 leading-relaxed">
                  {sampleContent.sample_lines?.join('\n') || 'No content preview available.'}
                </pre>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-xs font-mono text-slate-500">
              Click "Inspect" on any dataset file to preview genuine samples and verify structure.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
