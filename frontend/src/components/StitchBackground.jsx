import React, { useEffect, useRef } from 'react';

export default function StitchBackground() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animationFrameId;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    window.addEventListener('resize', handleResize);

    const particles = [];
    const PARTICLE_COUNT = 75;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: Math.random() * 1.6 + 0.4,
        speedX: (Math.random() - 0.5) * 0.45,
        speedY: (Math.random() - 0.5) * 0.45,
        alpha: Math.random() * 0.6 + 0.2,
        pulseSpeed: 0.02 + Math.random() * 0.03,
      });
    }

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.speedX;
        p.y += p.speedY;

        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;

        p.alpha += Math.sin(Date.now() * p.pulseSpeed * 0.05) * 0.01;
        const clampedAlpha = Math.max(0.1, Math.min(0.85, p.alpha));

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(0, 243, 255, ${clampedAlpha})`;
        ctx.shadowBlur = 8;
        ctx.shadowColor = '#00f3ff';
        ctx.fill();
      }
      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <>
      {/* Ambient CRT / Grid Scanlines */}
      <div className="crt-scanlines absolute inset-0 z-20 pointer-events-none opacity-40" />

      {/* Ambient Grid & Technical Vignette */}
      <div className="hud-grid-pattern absolute inset-0 pointer-events-none z-10 opacity-25" />

      {/* Volumetric Diagonal Corner Light Beams (matching Stitch reference) */}
      <div className="absolute inset-0 pointer-events-none z-15 overflow-hidden">
        {/* Top Left Beam */}
        <div
          className="absolute -top-32 -left-32 w-[600px] h-[600px] blur-2xl"
          style={{
            background: 'linear-gradient(135deg, rgba(0, 243, 255, 0.25) 0%, rgba(0, 119, 153, 0.05) 50%, transparent 100%)',
            transform: 'rotate(12deg)',
            animation: 'beamSweep 8s ease-in-out infinite',
          }}
        />
        {/* Top Right Beam */}
        <div
          className="absolute -top-32 -right-32 w-[600px] h-[600px] blur-2xl"
          style={{
            background: 'linear-gradient(225deg, rgba(0, 243, 255, 0.25) 0%, rgba(0, 119, 153, 0.05) 50%, transparent 100%)',
            transform: 'rotate(-12deg)',
            animation: 'beamSweep 9s ease-in-out infinite 1s',
          }}
        />
        {/* Bottom Left Beam */}
        <div
          className="absolute -bottom-32 -left-32 w-[550px] h-[550px] blur-2xl"
          style={{
            background: 'linear-gradient(45deg, rgba(0, 243, 255, 0.20) 0%, rgba(0, 221, 255, 0.05) 50%, transparent 100%)',
            transform: 'rotate(-12deg)',
            animation: 'beamSweep 7s ease-in-out infinite 0.5s',
          }}
        />
        {/* Bottom Right Beam */}
        <div
          className="absolute -bottom-32 -right-32 w-[550px] h-[550px] blur-2xl"
          style={{
            background: 'linear-gradient(315deg, rgba(0, 243, 255, 0.20) 0%, rgba(0, 221, 255, 0.05) 50%, transparent 100%)',
            transform: 'rotate(12deg)',
            animation: 'beamSweep 10s ease-in-out infinite 1.5s',
          }}
        />
      </div>

      {/* Particle Background Canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 z-10 pointer-events-none w-full h-full"
      />
    </>
  );
}
