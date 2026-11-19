import React, { useEffect, useRef } from 'react';

export default function StitchCenterHud({ state = 'IDLE', onCoreClick }) {
  const svgRef = useRef(null);
  const waveCanvasRef = useRef(null);

  // Dynamic rotation speeds & glow filter according to HUD state
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const layerOuter = svg.querySelector('#layerOuter');
    const layerRadialTicks = svg.querySelector('#layerRadialTicks');
    const layerMechanical = svg.querySelector('#layerMechanical');
    const layerDataRing = svg.querySelector('#layerDataRing');
    const layerAperture = svg.querySelector('#layerAperture');

    const setSpeeds = (s1, s2, s3, s4, s5) => {
      if (layerOuter) layerOuter.style.animationDuration = `${s1}s`;
      if (layerRadialTicks) layerRadialTicks.style.animationDuration = `${s2}s`;
      if (layerMechanical) layerMechanical.style.animationDuration = `${s3}s`;
      if (layerDataRing) layerDataRing.style.animationDuration = `${s4}s`;
      if (layerAperture) layerAperture.style.animationDuration = `${s5}s`;
    };

    switch (state) {
      case 'IDLE':
        svg.style.filter = 'drop-shadow(0 0 20px rgba(0,243,255,0.25))';
        setSpeeds(120, 95, 64, 48, 20);
        break;
      case 'LISTENING':
        svg.style.filter = 'drop-shadow(0 0 35px rgba(0,243,255,0.65))';
        setSpeeds(60, 45, 30, 24, 12);
        break;
      case 'PROCESSING':
        svg.style.filter = 'drop-shadow(0 0 45px rgba(0,255,230,0.8))';
        setSpeeds(25, 20, 15, 12, 6);
        break;
      case 'SPEAKING':
        svg.style.filter = 'drop-shadow(0 0 30px rgba(0,243,255,0.5))';
        setSpeeds(70, 55, 35, 28, 14);
        break;
      case 'EXECUTING':
        svg.style.filter = 'drop-shadow(0 0 40px rgba(0,243,255,0.75))';
        setSpeeds(35, 28, 18, 14, 8);
        break;
      case 'SUCCESS':
        svg.style.filter = 'drop-shadow(0 0 50px rgba(0,243,255,0.9))';
        setSpeeds(20, 16, 12, 10, 5);
        break;
      default:
        setSpeeds(120, 95, 64, 48, 20);
    }
  }, [state]);

  // Subtle Parallax mouse interactivity on HUD SVG
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!svgRef.current) return;
      const offsetX = (e.clientX - window.innerWidth / 2) * 0.015;
      const offsetY = (e.clientY - window.innerHeight / 2) * 0.015;
      svgRef.current.style.transform = `translate(${offsetX}px, ${offsetY}px)`;
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  // Voice Waveform Canvas animation inside central core
  useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let wavePhase = 0;
    let animId;

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      const baseRadius = 54;

      wavePhase += 0.05;

      let amplitude = 2;
      const wavePoints = 48;

      if (state === 'LISTENING') {
        amplitude = 9 + Math.sin(wavePhase * 3) * 4;
      } else if (state === 'PROCESSING') {
        amplitude = 6 + Math.cos(wavePhase * 6) * 3;
      } else if (state === 'SPEAKING') {
        amplitude = 11 + Math.sin(wavePhase * 4.5) * 6;
      } else if (state === 'EXECUTING') {
        amplitude = 8;
      }

      // Outer radial waveform
      ctx.beginPath();
      for (let i = 0; i <= wavePoints; i++) {
        const theta = (i / wavePoints) * Math.PI * 2;
        const offset = Math.sin(theta * 8 + wavePhase) * amplitude;
        const r = baseRadius + offset;
        const x = cx + Math.cos(theta) * r;
        const y = cy + Math.sin(theta) * r;

        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = '#00f3ff';
      ctx.lineWidth = 1.6;
      ctx.shadowColor = '#00f3ff';
      ctx.shadowBlur = 10;
      ctx.stroke();

      // Mirror inner counter-wave during listening/speaking
      if (state === 'LISTENING' || state === 'SPEAKING') {
        ctx.beginPath();
        for (let i = 0; i <= wavePoints; i++) {
          const theta = (i / wavePoints) * Math.PI * 2;
          const offset = Math.cos(theta * 10 - wavePhase * 1.5) * (amplitude * 0.7);
          const r = baseRadius - 16 + offset;
          const x = cx + Math.cos(theta) * r;
          const y = cy + Math.sin(theta) * r;

          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = 'rgba(0, 243, 255, 0.7)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animId);
  }, [state]);

  return (
    <div
      className="relative z-20 w-[92vmin] h-[92vmin] max-w-[1000px] max-h-[1000px] flex items-center justify-center cursor-pointer select-none"
      onClick={onCoreClick}
      title="Click Core to toggle HUD state"
    >
      <svg
        id="hudSvg"
        ref={svgRef}
        viewBox="0 0 1000 1000"
        className="w-full h-full overflow-visible transition-transform duration-200"
        style={{ filter: 'drop-shadow(0 0 20px rgba(0,243,255,0.25))' }}
      >
        <defs>
          {/* Filter for HUD Bloom */}
          <filter id="hologramGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3.5" result="blur1" />
            <feGaussianBlur stdDeviation="9" result="blur2" />
            <feMerge>
              <feMergeNode in="blur2" />
              <feMergeNode in="blur1" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* Strong Core Glow */}
          <filter id="coreGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feGaussianBlur stdDeviation="18" result="intense" />
            <feMerge>
              <feMergeNode in="intense" />
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* Gradients */}
          <radialGradient id="centerOrbGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="25%" stopColor="#00f3ff" stopOpacity="0.95" />
            <stop offset="60%" stopColor="#007799" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#021422" stopOpacity="0" />
          </radialGradient>

          <linearGradient id="beamGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00f3ff" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#005577" stopOpacity="0.1" />
          </linearGradient>

          {/* Dynamic Circular Markers Pattern */}
          <pattern id="dotPattern" x="0" y="0" width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="0.8" fill="#00f3ff" opacity="0.4" />
          </pattern>
        </defs>

        {/* BASE AMBIENT CIRCULAR GLOW BEHIND HUD */}
        <circle cx="500" cy="500" r="460" fill="none" stroke="#00f3ff" strokeWidth="0.75" opacity="0.15" strokeDasharray="2 10" />
        <circle cx="500" cy="500" r="480" fill="none" stroke="#00f3ff" strokeWidth="0.5" opacity="0.1" />

        {/* LAYER 1: OUTER PERIMETER CALIBRATION RINGS */}
        <g id="layerOuter" className="rot-cw-slow">
          <circle cx="500" cy="500" r="450" fill="none" stroke="#00f3ff" strokeWidth="1.8" opacity="0.65" strokeDasharray="140 85 40 85 140 85 40 85" filter="url(#hologramGlow)" />
          <circle cx="500" cy="500" r="442" fill="none" stroke="#00f3ff" strokeWidth="0.8" opacity="0.4" strokeDasharray="4 6" />
          <circle cx="500" cy="500" r="435" fill="none" stroke="#00f3ff" strokeWidth="1" opacity="0.3" strokeDasharray="500 20 200 40" />

          {/* Segmented Tick Blocks: 12 Cardinal and Intercardinal Major Blocks */}
          <g stroke="#00f3ff" opacity="0.75" strokeWidth="1.5">
            <line x1="500" y1="46" x2="500" y2="64" />
            <line x1="500" y1="954" x2="500" y2="936" />
            <line x1="46" y1="500" x2="64" y2="500" />
            <line x1="954" y1="500" x2="936" y2="500" />
            <line x1="178" y1="178" x2="192" y2="192" />
            <line x1="822" y1="178" x2="808" y2="192" />
            <line x1="178" y1="822" x2="192" y2="808" />
            <line x1="822" y1="822" x2="808" y2="808" />
          </g>
        </g>

        {/* LAYER 2: COUNTER-ROTATING RADIAL GRADUATION */}
        <g id="layerRadialTicks" className="rot-ccw-slow">
          <circle cx="500" cy="500" r="418" fill="none" stroke="#00f3ff" strokeWidth="4" opacity="0.5" strokeDasharray="1.5 5.75" />
          <circle cx="500" cy="500" r="405" fill="none" stroke="#0df" strokeWidth="1" opacity="0.6" strokeDasharray="60 15 15 15 60 45" />
          <circle cx="500" cy="500" r="396" fill="none" stroke="#0099bb" strokeWidth="0.75" opacity="0.5" />

          {/* Peripheral Technical Micro-text on HUD Ring */}
          <text fontFamily="'Share Tech Mono'" fontSize="6.5" fill="#00f3ff" opacity="0.7" letterSpacing="3" textAnchor="middle">
            <textPath href="#textPathRing1" startOffset="10%">
              MARK-VII // SYSTEM CALIBRATION ACTIVE
            </textPath>
            <textPath href="#textPathRing1" startOffset="60%">
              QUANTUM SYNERGY 104.28 // VECTOR COMPLETED
            </textPath>
          </text>
          <path id="textPathRing1" d="M 500,500 m -400,0 a 400,400 0 1,1 800,0 a 400,400 0 1,1 -800,0" fill="none" />
        </g>

        {/* LAYER 3: MECHANICAL SEGMENTED GEAR-LIKE ARCS */}
        <g id="layerMechanical" className="rot-cw-mid">
          <circle cx="500" cy="500" r="375" fill="none" stroke="#00f3ff" strokeWidth="8" opacity="0.35" strokeDasharray="35 15 8 10 120 25 15 8" />
          <circle cx="500" cy="500" r="375" fill="none" stroke="#00f3ff" strokeWidth="2.5" opacity="0.9" strokeDasharray="120 230" filter="url(#hologramGlow)" />
          <circle cx="500" cy="500" r="360" fill="none" stroke="#00d5ff" strokeWidth="1.2" opacity="0.55" strokeDasharray="8 6 18 10" />

          {/* Radial spoke nodes */}
          <g stroke="#00f3ff" opacity="0.6" strokeWidth="1.2">
            <line x1="500" y1="140" x2="500" y2="165" />
            <line x1="500" y1="835" x2="500" y2="860" />
            <line x1="140" y1="500" x2="165" y2="500" />
            <line x1="835" y1="500" x2="860" y2="500" />
            <circle cx="500" cy="138" r="2.5" fill="#00f3ff" />
            <circle cx="500" cy="862" r="2.5" fill="#00f3ff" />
            <circle cx="138" cy="500" r="2.5" fill="#00f3ff" />
            <circle cx="862" cy="500" r="2.5" fill="#00f3ff" />
          </g>
        </g>

        {/* LAYER 4: FAST INNER ENCODED DATA RINGS */}
        <g id="layerDataRing" className="rot-ccw-mid">
          <circle cx="500" cy="500" r="330" fill="none" stroke="#00f3ff" strokeWidth="2" opacity="0.75" strokeDasharray="180 30 80 40 40 20" filter="url(#hologramGlow)" />
          <circle cx="500" cy="500" r="322" fill="none" stroke="#007799" strokeWidth="0.8" opacity="0.5" />
          <circle cx="500" cy="500" r="312" fill="none" stroke="#00f3ff" strokeWidth="3" opacity="0.45" strokeDasharray="2 7" />

          {/* Hexagon cluster brackets on ring */}
          <g fill="none" stroke="#00f3ff" strokeWidth="1" opacity="0.8">
            <polygon points="500,185 508,190 508,200 500,205 492,200 492,190" />
            <polygon points="500,795 508,800 508,810 500,815 492,810 492,800" />
            <polygon points="185,500 190,508 200,508 205,500 200,492 190,492" />
            <polygon points="795,500 800,508 810,508 815,500 810,492 800,492" />
          </g>
        </g>

        {/* LAYER 5: CIRCUITRY BUS & CONNECTING INTERFACES */}
        <g id="layerCircuits" opacity="0.7">
          <path d="M 500,220 L 500,260 L 540,300 L 590,300" fill="none" stroke="#00f3ff" strokeWidth="1.2" opacity="0.6" />
          <circle cx="590" cy="300" r="2.5" fill="#00f3ff" className="blink-item" />

          <path d="M 500,780 L 500,740 L 460,700 L 410,700" fill="none" stroke="#00f3ff" strokeWidth="1.2" opacity="0.6" />
          <circle cx="410" cy="700" r="2.5" fill="#00f3ff" className="blink-item" />

          <path d="M 220,500 L 260,500 L 300,460 L 300,410" fill="none" stroke="#00f3ff" strokeWidth="1.2" opacity="0.6" />
          <circle cx="300" cy="410" r="2.5" fill="#00f3ff" className="blink-item" />

          <path d="M 780,500 L 740,500 L 700,540 L 700,590" fill="none" stroke="#00f3ff" strokeWidth="1.2" opacity="0.6" />
          <circle cx="700" cy="590" r="2.5" fill="#00f3ff" className="blink-item" />

          {/* Traveling bright energy pulses on circles */}
          <circle cx="500" cy="500" r="280" fill="none" stroke="#00f3ff" strokeWidth="2.5" opacity="0.85" strokeDasharray="30 400" strokeLinecap="round" className="rot-cw-fast" filter="url(#hologramGlow)" />
          <circle cx="500" cy="500" r="280" fill="none" stroke="#00f3ff" strokeWidth="0.75" opacity="0.3" />
        </g>

        {/* LAYER 6: INNER PRECISION HUD DIALS & COMPASS */}
        <g id="layerInnerDials" className="rot-cw-mid">
          <circle cx="500" cy="500" r="245" fill="none" stroke="#00f3ff" strokeWidth="1" opacity="0.4" strokeDasharray="5 5" />
          <circle cx="500" cy="500" r="235" fill="none" stroke="#00f3ff" strokeWidth="3" opacity="0.8" strokeDasharray="45 25 15 25" filter="url(#hologramGlow)" />
          <circle cx="500" cy="500" r="222" fill="none" stroke="#0088aa" strokeWidth="0.75" opacity="0.6" />
          <circle cx="500" cy="500" r="212" fill="none" stroke="#00f3ff" strokeWidth="3" opacity="0.6" strokeDasharray="1 7" />
        </g>

        {/* LAYER 7: RAPID COUNTER-RING & CORE APERTURE */}
        <g id="layerAperture" className="rot-ccw-fast">
          <circle cx="500" cy="500" r="185" fill="none" stroke="#00f3ff" strokeWidth="4.5" opacity="0.85" strokeDasharray="60 35" filter="url(#hologramGlow)" />
          <circle cx="500" cy="500" r="172" fill="none" stroke="#00e5ff" strokeWidth="1.2" opacity="0.5" strokeDasharray="8 4 2 4" />
          <circle cx="500" cy="500" r="158" fill="none" stroke="#00f3ff" strokeWidth="2" opacity="0.7" strokeDasharray="25 10 50 15" />

          {/* 8 Aperture Lines */}
          <g stroke="#00f3ff" strokeWidth="1" opacity="0.5">
            <line x1="500" y1="335" x2="500" y2="350" />
            <line x1="500" y1="650" x2="500" y2="665" />
            <line x1="335" y1="500" x2="350" y2="500" />
            <line x1="650" y1="500" x2="665" y2="500" />
          </g>
        </g>

        {/* LAYER 8: DENSE INNER TARGETING GEOMETRY */}
        <g id="layerTargeting" className="rot-cw-slow">
          <circle cx="500" cy="500" r="132" fill="none" stroke="#00f3ff" strokeWidth="1.5" opacity="0.85" strokeDasharray="70 20 15 20" filter="url(#hologramGlow)" />
          <circle cx="500" cy="500" r="120" fill="none" stroke="#007799" strokeWidth="0.8" opacity="0.5" />
          <circle cx="500" cy="500" r="108" fill="none" stroke="#00f3ff" strokeWidth="2.5" opacity="0.75" strokeDasharray="15 8" />

          {/* Precision crosshair needles */}
          <line x1="500" y1="380" x2="500" y2="425" stroke="#00f3ff" strokeWidth="1" opacity="0.75" />
          <line x1="500" y1="575" x2="500" y2="620" stroke="#00f3ff" strokeWidth="1" opacity="0.75" />
          <line x1="380" y1="500" x2="425" y2="500" stroke="#00f3ff" strokeWidth="1" opacity="0.75" />
          <line x1="575" y1="500" x2="620" y2="500" stroke="#00f3ff" strokeWidth="1" opacity="0.75" />
        </g>

        {/* LAYER 9: ULTRA-INNER VOICE RESPONSIVE CORE */}
        <g id="voiceCoreGroup">
          <circle id="coreBaseRing" cx="500" cy="500" r="88" fill="#01101d" fillOpacity="0.5" stroke="#00f3ff" strokeWidth="2" opacity="0.9" filter="url(#hologramGlow)" />
          <circle cx="500" cy="500" r="76" fill="none" stroke="#00f3ff" strokeWidth="0.8" opacity="0.5" strokeDasharray="4 4" />
          <circle cx="500" cy="500" r="64" fill="none" stroke="#00d5ff" strokeWidth="1.5" opacity="0.75" strokeDasharray="30 15 8 15" className="rot-ccw-fast" />

          {/* Concentric Radial Fine Gauge Inside Core */}
          <circle cx="500" cy="500" r="48" fill="none" stroke="#00f3ff" strokeWidth="1.8" opacity="0.85" filter="url(#hologramGlow)" />
          <circle cx="500" cy="500" r="36" fill="none" stroke="#007799" strokeWidth="0.8" opacity="0.6" />
          <circle cx="500" cy="500" r="24" fill="none" stroke="#00f3ff" strokeWidth="1.5" opacity="0.8" strokeDasharray="6 4" className="rot-cw-fast" />

          {/* Tiny Luminous Central Focal Point & Pulse */}
          <circle id="pulseCoreHalo" cx="500" cy="500" r="14" fill="url(#centerOrbGrad)" className="pulse-core" filter="url(#coreGlow)" />
          <circle id="focalPointDot" cx="500" cy="500" r="4.5" fill="#ffffff" filter="url(#coreGlow)" />
        </g>

        {/* Radial Target Coordinates & Micro-Callouts Inside Central Ring */}
        <g id="microCallouts" fontFamily="'Share Tech Mono'" fontSize="7" fill="#00f3ff" opacity="0.7" letterSpacing="1">
          <text x="500" y="475" textAnchor="middle" fontSize="6" fill="#00f3ff">
            SYS.AI // J.A.R.V.I.S.
          </text>
          <text x="500" y="533" textAnchor="middle" fontSize="6" fill="#00f3ff" className="font-semibold">
            {state}
          </text>
        </g>
      </svg>

      {/* Overlay Voice Waveform Canvas (Rendered directly in the inner core circle) */}
      <canvas
        id="waveformCanvas"
        ref={waveCanvasRef}
        width="220"
        height="220"
        className="absolute pointer-events-none rounded-full z-25"
      />
    </div>
  );
}
