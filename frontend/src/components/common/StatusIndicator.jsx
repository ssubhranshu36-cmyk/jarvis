import React from 'react';

export default function StatusIndicator({ status = 'online', label, details }) {
  const getColors = () => {
    switch (status.toLowerCase()) {
      case 'online':
      case 'active':
      case 'connected':
      case 'healthy':
        return { dot: 'bg-cyan-400', glow: 'text-cyan-300', ping: true };
      case 'warning':
      case 'standby':
      case 'boundary':
        return { dot: 'bg-amber-400', glow: 'text-amber-300', ping: false };
      case 'error':
      case 'fault':
        return { dot: 'bg-red-500', glow: 'text-red-300', ping: true };
      case 'disconnected':
      case 'offline':
      default:
        return { dot: 'bg-gray-500', glow: 'text-gray-400', ping: false };
    }
  };

  const { dot, glow, ping } = getColors();

  return (
    <div className="inline-flex items-center gap-2 font-mono text-xs">
      <span className="relative flex h-2 w-2">
        {ping && (
          <span
            className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${dot}`}
          />
        )}
        <span className={`relative inline-flex rounded-full h-2 w-2 ${dot}`} />
      </span>
      <span className={`font-semibold uppercase tracking-wider ${glow}`}>
        {label || status}
      </span>
      {details && <span className="text-[10px] text-cyan-600">({details})</span>}
    </div>
  );
}
