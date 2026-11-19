import React from 'react';

export default function MetricGauge({
  label,
  value = 0,
  unit = '%',
  subText,
  variant = 'cyan',
}) {
  const numericVal = Math.min(100, Math.max(0, Number(value) || 0));

  const getBarColor = () => {
    if (numericVal >= 90) return 'bg-red-500 shadow-[0_0_12px_#ff2a2a]';
    if (numericVal >= 75) return 'bg-amber-400 shadow-[0_0_12px_#ffb300]';
    return 'bg-cyan-400 shadow-[0_0_12px_#00f3ff]';
  };

  return (
    <div className="space-y-1.5 font-mono">
      <div className="flex justify-between items-center text-xs">
        <span className="text-cyan-400/80 tracking-wider text-[11px] uppercase">
          {label}
        </span>
        <span className="font-bold text-cyan-200 tracking-wider">
          {numericVal.toFixed(1)}
          {unit}
        </span>
      </div>

      {/* Progress Track */}
      <div className="w-full h-2 bg-[#011422] rounded-full overflow-hidden border border-cyan-500/30 p-[1px]">
        <div
          className={`h-full rounded-full transition-all duration-500 ${getBarColor()}`}
          style={{ width: `${numericVal}%` }}
        />
      </div>

      {subText && (
        <div className="flex justify-between text-[10px] text-cyan-500/60 tracking-wider">
          {subText}
        </div>
      )}
    </div>
  );
}
