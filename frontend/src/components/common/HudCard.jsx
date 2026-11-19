import React from 'react';
import { motion } from 'framer-motion';

export default function HudCard({
  title,
  subtitle,
  badge,
  badgeVariant = 'cyan',
  children,
  className = '',
  action,
}) {
  const getBadgeStyle = () => {
    switch (badgeVariant) {
      case 'amber':
        return 'border-amber-500/50 text-amber-300 bg-amber-950/40';
      case 'red':
        return 'border-red-500/50 text-red-300 bg-red-950/40';
      case 'gray':
        return 'border-gray-500/50 text-gray-400 bg-gray-900/40';
      case 'cyan':
      default:
        return 'border-cyan-500/40 text-cyan-300 bg-cyan-950/40';
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`relative p-5 rounded-lg bg-[#020d18]/85 border border-cyan-500/30 backdrop-blur-md shadow-[0_0_25px_rgba(0,243,255,0.08)] ${className}`}
    >
      {/* 4 Corner Reticle Accents */}
      <div className="absolute top-0 left-0 w-2.5 h-2.5 border-t-2 border-l-2 border-cyan-300/80" />
      <div className="absolute top-0 right-0 w-2.5 h-2.5 border-t-2 border-r-2 border-cyan-300/80" />
      <div className="absolute bottom-0 left-0 w-2.5 h-2.5 border-b-2 border-l-2 border-cyan-300/80" />
      <div className="absolute bottom-0 right-0 w-2.5 h-2.5 border-b-2 border-r-2 border-cyan-300/80" />

      {/* Header */}
      {(title || badge || action) && (
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-cyan-500/20">
          <div>
            {title && (
              <h3 className="hud-orbitron text-xs font-bold text-cyan-200 tracking-[0.15em] text-glow">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="text-[10px] text-cyan-500/70 font-mono tracking-wider mt-0.5">
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            {badge && (
              <span
                className={`text-[9px] px-2 py-0.5 border rounded uppercase font-mono tracking-widest ${getBadgeStyle()}`}
              >
                {badge}
              </span>
            )}
            {action}
          </div>
        </div>
      )}

      {/* Body Content */}
      <div className="text-cyan-300 font-mono text-xs">{children}</div>
    </motion.div>
  );
}
