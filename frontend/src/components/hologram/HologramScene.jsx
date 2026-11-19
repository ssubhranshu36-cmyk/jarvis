import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import HologramCore from './HologramCore';
import ConcentricRings3D from './ConcentricRings3D';
import ParticleField3D from './ParticleField3D';
import TechnicalIndicators3D from './TechnicalIndicators3D';

export default function HologramScene({ state = 'IDLE', onCoreClick }) {
  const sceneGroupRef = useRef(null);

  // Smooth holographic tilt following pointer in normalized screen space
  useFrame((clockState, delta) => {
    if (!sceneGroupRef.current) return;
    const { pointer } = clockState;

    // Target tilt angles (subtle 3D holographic parallax)
    const targetRotX = -pointer.y * 0.18;
    const targetRotY = pointer.x * 0.18;

    // Smooth lerping
    sceneGroupRef.current.rotation.x = THREE.MathUtils.lerp(
      sceneGroupRef.current.rotation.x,
      targetRotX,
      delta * 4
    );
    sceneGroupRef.current.rotation.y = THREE.MathUtils.lerp(
      sceneGroupRef.current.rotation.y,
      targetRotY,
      delta * 4
    );
  });

  return (
    <group
      ref={sceneGroupRef}
      position={[0, 0, 0]}
      onClick={onCoreClick}
      cursor="pointer"
    >
      {/* Central Animated 3D Holographic Core */}
      <HologramCore state={state} />

      {/* Concentric Rotating 3D Spiral and Segmented Rings */}
      <ConcentricRings3D state={state} />

      {/* 3D Particle Field & Swirling Energy Vortex */}
      <ParticleField3D state={state} />

      {/* Rotating Technical Indicators, Reticles & Crosshairs */}
      <TechnicalIndicators3D state={state} />
    </group>
  );
}
