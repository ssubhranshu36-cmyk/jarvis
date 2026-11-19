import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export default function ConcentricRings3D({ state = 'IDLE' }) {
  const ring1Ref = useRef(null);
  const ring2Ref = useRef(null);
  const ring3Ref = useRef(null);
  const ring4Ref = useRef(null);
  const ring5Ref = useRef(null);
  const ring6Ref = useRef(null);
  const ring7Ref = useRef(null);
  const ring8Ref = useRef(null);

  // Speed multiplier based on state
  const getSpeedMultiplier = () => {
    switch (state) {
      case 'PROCESSING':
        return 3.5;
      case 'LISTENING':
        return 1.8;
      case 'RESPONDING':
      case 'SPEAKING':
        return 2.2;
      case 'EXECUTING':
        return 3.0;
      case 'ERROR':
        return 0.4;
      case 'DISCONNECTED':
        return 0.2;
      case 'IDLE':
      default:
        return 1.0;
    }
  };

  const primaryColor = state === 'ERROR' ? '#ff2a2a' : state === 'DISCONNECTED' ? '#ff9e00' : '#00f3ff';
  const turquoiseColor = state === 'ERROR' ? '#ff7373' : state === 'DISCONNECTED' ? '#cc7a00' : '#00e5ff';
  const deepColor = state === 'ERROR' ? '#990000' : state === 'DISCONNECTED' ? '#553300' : '#007799';

  // Construct segmented circular line geometries for authentic Stitch HUD appearance
  const createSegmentedRingGeometry = (radius, segments, gaps) => {
    const points = [];
    const step = (Math.PI * 2) / segments;
    for (let i = 0; i < segments; i++) {
      if (i % gaps !== 0) {
        const theta1 = i * step;
        const theta2 = (i + 0.8) * step;
        points.push(new THREE.Vector3(Math.cos(theta1) * radius, Math.sin(theta1) * radius, 0));
        points.push(new THREE.Vector3(Math.cos(theta2) * radius, Math.sin(theta2) * radius, 0));
      }
    }
    const geom = new THREE.BufferGeometry().setFromPoints(points);
    return geom;
  };

  const ring1Geom = useMemo(() => createSegmentedRingGeometry(4.4, 64, 4), []);
  const ring2Geom = useMemo(() => createSegmentedRingGeometry(3.9, 128, 2), []);
  const ring3Geom = useMemo(() => createSegmentedRingGeometry(3.5, 48, 3), []);
  const ring4Geom = useMemo(() => createSegmentedRingGeometry(3.1, 72, 5), []);
  const ring6Geom = useMemo(() => createSegmentedRingGeometry(2.2, 56, 4), []);
  const ring7Geom = useMemo(() => createSegmentedRingGeometry(1.7, 32, 2), []);
  const ring8Geom = useMemo(() => createSegmentedRingGeometry(1.25, 24, 3), []);

  // 3D Spiral curve geometry for Ring 5
  const spiralGeom = useMemo(() => {
    const points = [];
    const turns = 2.5;
    const totalPoints = 180;
    for (let i = 0; i <= totalPoints; i++) {
      const progress = i / totalPoints;
      const theta = progress * Math.PI * 2 * turns;
      const r = 2.4 + progress * 0.45;
      const z = (progress - 0.5) * 0.25;
      points.push(new THREE.Vector3(Math.cos(theta) * r, Math.sin(theta) * r, z));
    }
    return new THREE.BufferGeometry().setFromPoints(points);
  }, []);

  useFrame((clockState, delta) => {
    const mult = getSpeedMultiplier();

    if (ring1Ref.current) ring1Ref.current.rotation.z -= delta * 0.08 * mult;
    if (ring2Ref.current) ring2Ref.current.rotation.z += delta * 0.14 * mult;
    if (ring3Ref.current) ring3Ref.current.rotation.z -= delta * 0.18 * mult;
    if (ring4Ref.current) ring4Ref.current.rotation.z += delta * 0.22 * mult;
    if (ring5Ref.current) ring5Ref.current.rotation.z -= delta * 0.3 * mult;
    if (ring6Ref.current) ring6Ref.current.rotation.z += delta * 0.25 * mult;
    if (ring7Ref.current) ring7Ref.current.rotation.z -= delta * 0.45 * mult;
    if (ring8Ref.current) ring8Ref.current.rotation.z += delta * 0.15 * mult;
  });

  return (
    <group position={[0, 0, 0]}>
      {/* LAYER 1: OUTER CALIBRATION RING (Z: 0.05) */}
      <group ref={ring1Ref} position={[0, 0, 0.05]}>
        <lineSegments geometry={ring1Geom}>
          <lineBasicMaterial
            color={primaryColor}
            transparent
            opacity={state === 'DISCONNECTED' ? 0.3 : 0.85}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </lineSegments>
        <mesh>
          <ringGeometry args={[4.45, 4.47, 96]} />
          <meshBasicMaterial
            color={deepColor}
            transparent
            opacity={0.35}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* LAYER 2: COUNTER-ROTATING RADIAL GRADUATION (Z: -0.1) */}
      <group ref={ring2Ref} position={[0, 0, -0.1]}>
        <lineSegments geometry={ring2Geom}>
          <lineBasicMaterial
            color={turquoiseColor}
            transparent
            opacity={state === 'DISCONNECTED' ? 0.25 : 0.75}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </lineSegments>
        <mesh>
          <ringGeometry args={[3.88, 3.90, 80]} />
          <meshBasicMaterial
            color={primaryColor}
            transparent
            opacity={0.3}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* LAYER 3: MECHANICAL GEAR TRACK & SPOKES (Z: 0.15) */}
      <group ref={ring3Ref} position={[0, 0, 0.15]}>
        <lineSegments geometry={ring3Geom}>
          <lineBasicMaterial
            color={primaryColor}
            transparent
            opacity={state === 'DISCONNECTED' ? 0.35 : 0.9}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </lineSegments>
        {/* 4 Cardinal Spoke Node Spheres */}
        {[0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2].map((angle, idx) => (
          <mesh
            key={idx}
            position={[Math.cos(angle) * 3.5, Math.sin(angle) * 3.5, 0]}
          >
            <sphereGeometry args={[0.045, 12, 12]} />
            <meshBasicMaterial
              color={turquoiseColor}
              transparent
              opacity={0.9}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        ))}
      </group>

      {/* LAYER 4: ENCODED DATA MATRIX RING & HEXAGONS (Z: -0.05) */}
      <group ref={ring4Ref} position={[0, 0, -0.05]}>
        <lineSegments geometry={ring4Geom}>
          <lineBasicMaterial
            color={primaryColor}
            transparent
            opacity={state === 'DISCONNECTED' ? 0.25 : 0.8}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </lineSegments>
        {/* Cardinal Hexagonal Brackets */}
        {[0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2].map((angle, idx) => (
          <mesh
            key={idx}
            position={[Math.cos(angle) * 3.1, Math.sin(angle) * 3.1, 0]}
            rotation={[0, 0, angle]}
          >
            <ringGeometry args={[0.08, 0.11, 6]} />
            <meshBasicMaterial
              color={turquoiseColor}
              transparent
              opacity={0.85}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        ))}
      </group>

      {/* LAYER 5: 3D CONCENTRIC SPIRAL CIRCUITRY (Z: 0.2) */}
      <group ref={ring5Ref} position={[0, 0, 0.2]}>
        <line geometry={spiralGeom}>
          <lineBasicMaterial
            color={turquoiseColor}
            transparent
            opacity={state === 'DISCONNECTED' ? 0.25 : 0.8}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </line>
      </group>

      {/* LAYER 6: INNER PRECISION HUD DIALS (Z: -0.15) */}
      <group ref={ring6Ref} position={[0, 0, -0.15]}>
        <lineSegments geometry={ring6Geom}>
          <lineBasicMaterial
            color={primaryColor}
            transparent
            opacity={state === 'DISCONNECTED' ? 0.25 : 0.75}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </lineSegments>
      </group>

      {/* LAYER 7: RAPID COUNTER-RING & APERTURE IRIS (Z: 0.1) */}
      <group ref={ring7Ref} position={[0, 0, 0.1]}>
        <lineSegments geometry={ring7Geom}>
          <lineBasicMaterial
            color={primaryColor}
            transparent
            opacity={state === 'DISCONNECTED' ? 0.35 : 0.9}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </lineSegments>
        <mesh>
          <torusGeometry args={[1.7, 0.015, 12, 48]} />
          <meshBasicMaterial
            color={deepColor}
            transparent
            opacity={0.4}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      </group>

      {/* LAYER 8: TARGETING RETICLE & CROSSHAIRS (Z: -0.05) */}
      <group ref={ring8Ref} position={[0, 0, -0.05]}>
        <lineSegments geometry={ring8Geom}>
          <lineBasicMaterial
            color={primaryColor}
            transparent
            opacity={state === 'DISCONNECTED' ? 0.3 : 0.85}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </lineSegments>
      </group>
    </group>
  );
}
