import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export default function ParticleField3D({ state = 'IDLE' }) {
  const pointsRef = useRef(null);
  const PARTICLE_COUNT = 650;

  // Generate 3D spiral vortex particle coordinates & initial metadata
  const { positions, baseCoords, colors } = useMemo(() => {
    const pos = new Float32Array(PARTICLE_COUNT * 3);
    const coords = [];
    const col = new Float32Array(PARTICLE_COUNT * 3);

    const cyanColor = new THREE.Color('#00f3ff');
    const turquoiseColor = new THREE.Color('#00e5ff');
    const whiteColor = new THREE.Color('#ffffff');

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      // Logarithmic spiral distribution
      const radius = 0.6 + Math.pow(Math.random(), 1.5) * 4.2;
      const angle = Math.random() * Math.PI * 2;
      const z = (Math.random() - 0.5) * 0.9;
      const speed = 0.2 + (5.0 - radius) * 0.15; // Inner particles rotate faster

      coords.push({ radius, angle, z, speed, baseRadius: radius });

      pos[i * 3] = Math.cos(angle) * radius;
      pos[i * 3 + 1] = Math.sin(angle) * radius;
      pos[i * 3 + 2] = z;

      // Color variation between cyan, turquoise, and white hot
      const mixRatio = Math.random();
      const chosenColor =
        mixRatio > 0.8
          ? whiteColor
          : mixRatio > 0.4
          ? turquoiseColor
          : cyanColor;

      col[i * 3] = chosenColor.r;
      col[i * 3 + 1] = chosenColor.g;
      col[i * 3 + 2] = chosenColor.b;
    }

    return { positions: pos, baseCoords: coords, colors: col };
  }, []);

  const particleGeometry = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geom;
  }, [positions, colors]);

  useFrame((clockState, delta) => {
    if (!pointsRef.current) return;
    const posAttr = pointsRef.current.geometry.attributes.position;
    const array = posAttr.array;
    const t = clockState.clock.getElapsedTime();

    let speedMult = 1.0;
    let vortexInward = false;

    if (state === 'PROCESSING') {
      speedMult = 3.8;
      vortexInward = true;
    } else if (state === 'LISTENING') {
      speedMult = 1.6;
    } else if (state === 'SPEAKING' || state === 'RESPONDING') {
      speedMult = 2.0;
    } else if (state === 'EXECUTING') {
      speedMult = 3.0;
      vortexInward = true;
    } else if (state === 'ERROR') {
      speedMult = 0.5;
    } else if (state === 'DISCONNECTED') {
      speedMult = 0.2;
    }

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const coord = baseCoords[i];

      // Update angle
      coord.angle += coord.speed * speedMult * delta;

      // Subtle breathing or vortex effect
      let r = coord.radius;
      if (vortexInward) {
        // Spiral inward cycle
        r = 0.6 + ((coord.baseRadius - 0.6 + t * 0.5 * speedMult) % 4.2);
      } else if (state === 'LISTENING' || state === 'SPEAKING') {
        r = coord.baseRadius + Math.sin(t * 4 + coord.angle * 3) * 0.12;
      } else if (state === 'ERROR') {
        r = coord.baseRadius + (Math.random() - 0.5) * 0.08; // jitter
      }

      array[i * 3] = Math.cos(coord.angle) * r;
      array[i * 3 + 1] = Math.sin(coord.angle) * r;
      array[i * 3 + 2] = coord.z + Math.sin(t * 2 + coord.angle) * 0.05;
    }

    posAttr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} geometry={particleGeometry}>
      <pointsMaterial
        size={0.038}
        vertexColors={state !== 'ERROR' && state !== 'DISCONNECTED'}
        color={
          state === 'ERROR'
            ? '#ff2a2a'
            : state === 'DISCONNECTED'
            ? '#ff9e00'
            : '#ffffff'
        }
        transparent
        opacity={state === 'DISCONNECTED' ? 0.35 : 0.85}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  );
}
