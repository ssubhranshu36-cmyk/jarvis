import React, { useState, useEffect, useRef } from 'react';
import Navigation from './components/Navigation';
import Overview from './components/Overview';
import DatasetManager from './components/DatasetManager';
import TokenizerStudio from './components/TokenizerStudio';
import ModelStudio from './components/ModelStudio';
import TrainingStudio from './components/TrainingStudio';
import EvaluationStudio from './components/EvaluationStudio';
import CheckpointManager from './components/CheckpointManager';
import ExperimentManager from './components/ExperimentManager';

export default function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [telemetry, setTelemetry] = useState({
    status: 'IDLE',
    step: 0,
    total_steps: 0,
    epoch: 0,
    total_epochs: 0,
    current_loss: 'N/A',
    learning_rate: 'N/A',
    elapsed_seconds: 0,
    hardware: {
      cpu_percent: 0,
      ram_percent: 0,
      ram_used_gb: 0,
      ram_total_gb: 0,
      gpu_available: false,
      gpu_name: null
    }
  });

  const [modelConfig, setModelConfig] = useState(null);
  const [datasetSummary, setDatasetSummary] = useState(null);
  const wsRef = useRef(null);

  // Fetch overview telemetry and configurations
  const fetchOverview = async () => {
    try {
      const res = await fetch('/api/overview');
      if (res.ok) {
        const data = await res.json();
        if (data.training_status) {
          setTelemetry(prev => ({
            ...prev,
            ...data.training_status,
            status: data.training_status.state || data.training_status.status || 'IDLE'
          }));
        }
        if (data.model_summary) {
          setModelConfig(data.model_summary);
        }
        if (data.dataset_summary) {
          setDatasetSummary(data.dataset_summary);
        }
      }
    } catch (err) {
      console.error("Overview fetch error:", err);
    }
  };

  useEffect(() => {
    fetchOverview();
    const interval = setInterval(fetchOverview, 4000);
    return () => clearInterval(interval);
  }, []);

  // WebSocket Connection
  useEffect(() => {
    let ws;
    const connectWs = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/training`;
      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        console.log("[JARVIS-BRAIN WS] Connected to live training stream.");
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'telemetry' || msg.status) {
            setTelemetry(prev => ({
              ...prev,
              ...msg,
              status: msg.state || msg.status || prev.status
            }));
          }
        } catch (err) {
          console.error("WS Parse error:", err);
        }
      };

      ws.onclose = () => {
        console.log("[JARVIS-BRAIN WS] Disconnected. Reconnecting in 3s...");
        setTimeout(connectWs, 3000);
      };

      wsRef.current = ws;
    };

    connectWs();
    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  // Training Control Handlers
  const handleStartTraining = async (customConfig) => {
    try {
      const res = await fetch('/api/training/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(customConfig || {})
      });
      const data = await res.json();
      if (res.ok) {
        fetchOverview();
      } else {
        alert(`Failed to start training: ${data.detail || data.error || 'Unknown error'}`);
      }
    } catch (err) {
      alert(`Error: ${err.message}`);
    }
  };

  const handlePauseTraining = async () => {
    try {
      const res = await fetch('/api/training/pause', { method: 'POST' });
      if (res.ok) fetchOverview();
    } catch (err) {
      console.error(err);
    }
  };

  const handleResumeTraining = async () => {
    try {
      const res = await fetch('/api/training/resume', { method: 'POST' });
      if (res.ok) fetchOverview();
    } catch (err) {
      console.error(err);
    }
  };

  const handleStopTraining = async () => {
    if (!window.confirm("Gracefully stop current training run and snapshot checkpoint?")) return;
    try {
      const res = await fetch('/api/training/stop', { method: 'POST' });
      if (res.ok) fetchOverview();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#060910] text-slate-100 selection:bg-cyan-500 selection:text-black">
      {/* Sidebar Navigation */}
      <Navigation 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        trainingState={telemetry.status}
      />

      {/* Main Content Area */}
      <main className="flex-1 p-8 overflow-y-auto max-w-7xl mx-auto">
        {activeTab === 'overview' && (
          <Overview
            telemetry={telemetry}
            modelConfig={modelConfig}
            datasetSummary={datasetSummary}
            onStartTraining={() => handleStartTraining()}
            onPauseTraining={handlePauseTraining}
            onResumeTraining={handleResumeTraining}
            onStopTraining={handleStopTraining}
            setActiveTab={setActiveTab}
          />
        )}

        {activeTab === 'datasets' && <DatasetManager />}
        {activeTab === 'tokenizer' && <TokenizerStudio />}
        {activeTab === 'model' && <ModelStudio />}
        
        {activeTab === 'training' && (
          <TrainingStudio
            telemetry={telemetry}
            onStartTraining={handleStartTraining}
            onPauseTraining={handlePauseTraining}
            onResumeTraining={handleResumeTraining}
            onStopTraining={handleStopTraining}
          />
        )}

        {activeTab === 'evaluation' && <EvaluationStudio />}
        {activeTab === 'checkpoints' && <CheckpointManager />}
        {activeTab === 'experiments' && <ExperimentManager />}
      </main>
    </div>
  );
}
