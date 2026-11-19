import React, { useRef, useEffect } from 'react';

export default function HolographicHudCanvas({ state = 'STANDBY', nightMode = false, onCoreClick }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animationFrameId;

    // Palette
    const primaryColor = nightMode ? '#ff2a2a' : '#00e5ff';
    const brightColor = nightMode ? '#ff7070' : '#80f0ff';
    const dimColor = nightMode ? 'rgba(255, 42, 42, 0.4)' : 'rgba(0, 229, 255, 0.4)';
    const glowColor = nightMode ? 'rgba(255, 42, 42, 0.2)' : 'rgba(0, 229, 255, 0.2)';

    // Resize
    const resize = () => {
      canvas.width = canvas.parentElement.clientWidth;
      canvas.height = canvas.parentElement.clientHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    // Particles
    const particles = Array.from({ length: 55 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      radius: Math.random() * 2 + 0.8,
      vx: (Math.random() - 0.5) * 0.6,
      vy: (Math.random() - 0.5) * 0.6,
      alpha: Math.random() * 0.6 + 0.2,
    }));

    // Mouse Parallax
    let targetX = 0;
    let targetY = 0;
    let mouseX = 0;
    let mouseY = 0;

    const onMouseMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const normX = (e.clientX - rect.left - canvas.width / 2) / (canvas.width / 2);
      const normY = (e.clientY - rect.top - canvas.height / 2) / (canvas.height / 2);
      targetX = normX * 24;
      targetY = normY * 18;
    };
    window.addEventListener('mousemove', onMouseMove);

    // Animation Loop
    let startTime = performance.now();

    const render = (time) => {
      const elapsed = (time - startTime) / 1000;
      const w = canvas.width;
      const h = canvas.height;

      // Smooth mouse interpolation
      mouseX += (targetX - mouseX) * 0.1;
      mouseY += (targetY - mouseY) * 0.1;

      const cx = w / 2 + mouseX;
      const cy = h / 2 + mouseY;
      const minDim = Math.min(w, h);
      const scale = Math.max(0.65, Math.min(1.3, minDim / 760));

      ctx.clearRect(0, 0, w, h);

      // 1. Ambient Background Glow
      const bgGrad = ctx.createRadialGradient(cx, cy, 10 * scale, cx, cy, 380 * scale);
      bgGrad.addColorStop(0, glowColor);
      bgGrad.addColorStop(1, 'transparent');
      ctx.fillStyle = bgGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 380 * scale, 0, Math.PI * 2);
      ctx.fill();

      // 2. Ambient Particles
      particles.forEach((p) => {
        p.x = (p.x + p.vx + w) % w;
        p.y = (p.y + p.vy + h) % h;
        ctx.fillStyle = primaryColor;
        ctx.globalAlpha = p.alpha * 0.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * scale, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1.0;

      // Modulation Speed
      let speedMult = 1.0;
      if (state === 'LISTENING') speedMult = 2.2;
      else if (state === 'PROCESSING' || state === 'EXECUTING') speedMult = 3.2;
      else if (state === 'SPEAKING') speedMult = 2.6;

      const rotOuter = (elapsed * 0.25 * speedMult) % (Math.PI * 2);
      const rotTicks = (-elapsed * 0.4 * speedMult) % (Math.PI * 2);
      const rotMech = (elapsed * 0.6 * speedMult) % (Math.PI * 2);
      const rotData = (-elapsed * 0.85 * speedMult) % (Math.PI * 2);
      const rotAperture = (-elapsed * 1.6 * speedMult) % (Math.PI * 2);
      const rotTargeting = (elapsed * 0.35 * speedMult) % (Math.PI * 2);
      const wavePhase = elapsed * 4.5 * speedMult;
      const corePulse = (Math.sin(elapsed * 3.2) + 1) / 2;

      // Layer 1: Outer Compass Rim (r ~ 270)
      const r1 = 270 * scale;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotOuter);
      ctx.strokeStyle = dimColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r1, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 36; i++) {
        const rad = (i * 10 * Math.PI) / 180;
        const isMajor = i % 9 === 0;
        const len = (isMajor ? 12 : 5) * scale;
        ctx.strokeStyle = isMajor ? brightColor : dimColor;
        ctx.lineWidth = isMajor ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo((r1 - len) * Math.cos(rad), (r1 - len) * Math.sin(rad));
        ctx.lineTo(r1 * Math.cos(rad), r1 * Math.sin(rad));
        ctx.stroke();
      }
      ctx.restore();

      // Layer 2: Segmented Calibration Ring (r ~ 240)
      const r2 = 240 * scale;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotTicks);
      ctx.fillStyle = primaryColor;
      for (let i = 0; i < 60; i += 2) {
        const rad = (i * 6 * Math.PI) / 180;
        ctx.beginPath();
        ctx.arc(r2 * Math.cos(rad), r2 * Math.sin(rad), 1.5 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Layer 3: Segmented Mechanical Flanges / Arcs (r ~ 205)
      const r3 = 205 * scale;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotMech);
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 3.5 * scale;
      [0, 90, 180, 270].forEach((startDeg) => {
        const sRad = (startDeg * Math.PI) / 180 + 0.15;
        const eRad = sRad + (72 * Math.PI) / 180;
        ctx.beginPath();
        ctx.arc(0, 0, r3, sRad, eRad);
        ctx.stroke();
      });
      ctx.restore();

      // Layer 4: Data Matrix Concentric Rings (r ~ 170)
      const r4 = 170 * scale;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotData);
      ctx.strokeStyle = dimColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, r4, 0, Math.PI * 2);
      ctx.arc(0, 0, r4 - 12 * scale, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const rad = (i * 30 * Math.PI) / 180;
        ctx.beginPath();
        ctx.moveTo((r4 - 12 * scale) * Math.cos(rad), (r4 - 12 * scale) * Math.sin(rad));
        ctx.lineTo(r4 * Math.cos(rad), r4 * Math.sin(rad));
        ctx.stroke();
      }
      ctx.restore();

      // Layer 5: Dynamic 64-Bar Radial Waveform Matrix (r ~ 130 to 160)
      const rWaveBase = 132 * scale;
      const waveAmp = (state === 'LISTENING' ? 30 : state === 'SPEAKING' ? 34 : 14) * scale;
      ctx.save();
      ctx.translate(cx, cy);
      for (let i = 0; i < 64; i++) {
        const rad = (i * 360 * Math.PI) / (64 * 180);
        const mod = (Math.sin(wavePhase + i * 0.45) * Math.cos(i * 0.25) + 1) / 2;
        const barLen = 4 * scale + mod * waveAmp;
        ctx.strokeStyle = mod > 0.75 ? brightColor : primaryColor;
        ctx.globalAlpha = 0.4 + mod * 0.55;
        ctx.lineWidth = 2.2 * scale;
        ctx.beginPath();
        ctx.moveTo(rWaveBase * Math.cos(rad), rWaveBase * Math.sin(rad));
        ctx.lineTo((rWaveBase + barLen) * Math.cos(rad), (rWaveBase + barLen) * Math.sin(rad));
        ctx.stroke();
      }
      ctx.restore();

      // Layer 6: Intermediate Reticle & Crosshairs (r ~ 118)
      const r6 = 118 * scale;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = dimColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, r6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = primaryColor;
      ctx.beginPath();
      ctx.moveTo(-r6 - 8 * scale, 0); ctx.lineTo(-r6 + 8 * scale, 0);
      ctx.moveTo(r6 - 8 * scale, 0); ctx.lineTo(r6 + 8 * scale, 0);
      ctx.moveTo(0, -r6 - 8 * scale); ctx.lineTo(0, -r6 + 8 * scale);
      ctx.moveTo(0, r6 - 8 * scale); ctx.lineTo(0, r6 + 8 * scale);
      ctx.stroke();
      ctx.restore();

      // Layer 7: Inner Aperture Iris Blades (r ~ 92)
      const r7 = 92 * scale;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotAperture);
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 2 * scale;
      for (let b = 0; b < 6; b++) {
        const a1 = (b * 60 * Math.PI) / 180;
        const a2 = a1 + (38 * Math.PI) / 180;
        ctx.beginPath();
        ctx.moveTo(r7 * Math.cos(a1), r7 * Math.sin(a1));
        ctx.lineTo(r7 * 0.72 * Math.cos(a2), r7 * 0.72 * Math.sin(a2));
        ctx.stroke();
      }
      ctx.restore();

      // Layer 8: Core Containment Ring (r ~ 68)
      const r8 = 68 * scale;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotTargeting);
      ctx.strokeStyle = brightColor;
      ctx.lineWidth = 3 * scale;
      [15, 135, 255].forEach((deg) => {
        const s = (deg * Math.PI) / 180;
        const e = s + (60 * Math.PI) / 180;
        ctx.beginPath();
        ctx.arc(0, 0, r8, s, e);
        ctx.stroke();
      });
      ctx.restore();

      // Layer 9: Central Arc Reactor Core (r ~ 46)
      const rCore = (46 + corePulse * 6) * scale;
      const coreGrad = ctx.createRadialGradient(cx, cy, 2 * scale, cx, cy, rCore * 1.5);
      coreGrad.addColorStop(0, brightColor);
      coreGrad.addColorStop(0.5, dimColor);
      coreGrad.addColorStop(1, 'transparent');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, rCore * 1.5, 0, Math.PI * 2);
      ctx.fill();

      // Core Border Ring
      ctx.strokeStyle = brightColor;
      ctx.lineWidth = 2.5 * scale;
      ctx.beginPath();
      ctx.arc(cx, cy, rCore, 0, Math.PI * 2);
      ctx.stroke();

      // Core Inverted Triangle
      ctx.save();
      ctx.translate(cx, cy);
      const triR = rCore * 0.65;
      ctx.strokeStyle = brightColor;
      ctx.lineWidth = 2 * scale;
      ctx.beginPath();
      ctx.moveTo(0, -triR);
      ctx.lineTo(triR * Math.cos(Math.PI / 6), triR * Math.sin(Math.PI / 6));
      ctx.lineTo(-triR * Math.cos(Math.PI / 6), triR * Math.sin(Math.PI / 6));
      ctx.closePath();
      ctx.stroke();

      // Center Microdot
      ctx.fillStyle = brightColor;
      ctx.beginPath();
      ctx.arc(0, 0, 4 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    const handleCanvasClick = (e) => {
      const rect = canvas.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const clickY = e.clientY - rect.top;
      const cx = canvas.width / 2 + mouseX;
      const cy = canvas.height / 2 + mouseY;
      const dist = Math.hypot(clickX - cx, clickY - cy);
      if (dist < 60) {
        if (onCoreClick) onCoreClick();
      }
    };
    canvas.addEventListener('click', handleCanvasClick);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('click', handleCanvasClick);
    };
  }, [state, nightMode, onCoreClick]);

  return <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />;
}
