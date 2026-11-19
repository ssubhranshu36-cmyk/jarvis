import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export default function HologramCore({ state = 'IDLE' }) {
  const coreMeshRef = useRef(null);
  const outerCageRef = useRef(null);
  const innerRingRef = useRef(null);
  const lightRef = useRef(null);
  const haloRef = useRef(null);

  // Determine core colors based on interface state
  const getColor = () => {
    switch (state) {
      case 'LISTENING':
        return { primary: '#00ffff', secondary: '#80ffff', intensity: 2.5 };
      case 'PROCESSING':
        return { primary: '#00ffd5', secondary: '#ffffff', intensity: 3.2 };
      case 'RESPONDING':
      case 'SPEAKING':
        return { primary: '#00e1ff', secondary: '#a6f4ff', intensity: 2.8 };
      case 'EXECUTING':
        return { primary: '#00b4d8', secondary: '#90e0ef', intensity: 3.0 };
      case 'ERROR':
        return { primary: '#ff2a2a', secondary: '#ff8585', intensity: 3.5 };
      case 'DISCONNECTED':
        return { primary: '#ff9e00', secondary: '#555555', intensity: 0.8 };
      case 'IDLE':
      default:
        return { primary: '#00f3ff', secondary: '#007799', intensity: 1.8 };
    }
  };

  const colors = getColor();

  useFrame((clockState, delta) => {
    const t = clockState.clock.getElapsedTime();

    // Pulse core scale and lighting
    let pulseSpeed = 2.0;
    let pulseAmp = 0.08;
    let rotSpeed = 0.5;

    if (state === 'PROCESSING') {
      pulseSpeed = 6.0;
      pulseAmp = 0.16;
      rotSpeed = 2.5;
    } else if (state === 'LISTENING') {
      pulseSpeed = 4.0;
      pulseAmp = 0.12;
      rotSpeed = 1.0;
    } else if (state === 'SPEAKING' || state === 'RESPONDING') {
      pulseSpeed = 5.0;
      pulseAmp = 0.14;
      rotSpeed = 1.2;
    } else if (state === 'ERROR') {
      pulseSpeed = 8.0;
      pulseAmp = 0.2;
      rotSpeed = 0.2;
    } else if (state === 'DISCONNECTED') {
      pulseSpeed = 0.8;
      pulseAmp = 0.04;
      rotSpeed = 0.1;
    }

    const scale = 1 + Math.sin(t * pulseSpeed) * pulseAmp;

    if (coreMeshRef.current) {
      coreMeshRef.current.scale.set(scale, scale, scale);
      coreMeshRef.current.rotation.y += delta * rotSpeed * 0.4;
      coreMeshRef.current.rotation.x += delta * rotSpeed * 0.2;
    }

    if (outerCageRef.current) {
      outerCageRef.current.rotation.y -= delta * rotSpeed * 0.6;
      outerCageRef.current.rotation.z += delta * rotSpeed * 0.3;
      const cageScale = 1.0 + Math.sin(t * pulseSpeed + 1) * (pulseAmp * 0.7);
      outerCageRef.current.scale.set(cageScale, cageScale, cageScale);
    }

    if (innerRingRef.current) {
      innerRingRef.current.rotation.z += delta * rotSpeed * 1.5;
    }

    if (haloRef.current) {
      const haloScale = 1.3 + Math.sin(t * pulseSpeed * 0.8) * 0.15;
      haloRef.current.scale.set(haloScale, haloScale, haloScale);
    }

    if (lightRef.current) {
      lightRef.current.intensity = colors.intensity * (0.8 + Math.sin(t * pulseSpeed) * 0.2);
    }
  });

  return (
    <group position={[0, 0, 0]}>
      {/* Central Luminous Point Light */}
      <pointLight
        ref={lightRef}
        color={colors.primary}
        intensity={colors.intensity}
        distance={8}
        decay={2}
      />

      {/* Center glowing core sphere */}
      <mesh ref={coreMeshRef}>
        <sphereGeometry args={[0.35, 32, 32]} />
        <meshBasicMaterial
          color={colors.primary}
          transparent
          opacity={state === 'DISCONNECTED' ? 0.35 : 0.85}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Central White Hot Focal Core */}
      <mesh>
        <sphereGeometry args={[0.12, 16, 16]} />
        <meshBasicMaterial
          color={state === 'ERROR' ? '#ff9999' : '#ffffff'}
          transparent
          opacity={state === 'DISCONNECTED' ? 0.3 : 0.95}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Geometric Outer Polyhedral Cage (Arc Reactor Lattice) */}
      <mesh ref={outerCageRef}>
        <icosahedronGeometry args={[0.62, 1]} />
        <meshBasicMaterial
          color={colors.secondary}
          wireframe
          transparent
          opacity={state === 'DISCONNECTED' ? 0.2 : 0.6}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Internal Rapid Rotating Calibration Gauge Ring */}
      <mesh ref={innerRingRef} rotation={[Math.PI / 4, 0, 0]}>
        <torusGeometry args={[0.78, 0.018, 16, 64]} />
        <meshBasicMaterial
          color={colors.primary}
          transparent
          opacity={state === 'DISCONNECTED' ? 0.25 : 0.75}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Ambient Pulsing Energy Halo */}
      <mesh ref={haloRef}>
        <ringGeometry args={[0.82, 0.95, 48]} />
        <meshBasicMaterial
          color={colors.primary}
          transparent
          opacity={state === 'DISCONNECTED' ? 0.1 : 0.35}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
