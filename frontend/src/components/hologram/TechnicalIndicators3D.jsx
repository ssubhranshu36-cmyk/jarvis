import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export default function TechnicalIndicators3D({ state = 'IDLE' }) {
  const crosshairRef = useRef(null);
  const bracketsRef = useRef(null);

  const primaryColor =
    state === 'ERROR'
      ? '#ff2a2a'
      : state === 'DISCONNECTED'
      ? '#ff9e00'
      : '#00f3ff';

  const turquoiseColor =
    state === 'ERROR'
      ? '#ff7373'
      : state === 'DISCONNECTED'
      ? '#cc7a00'
      : '#00e5ff';

  // Precision Crosshair Line Geometries
  const crosshairGeom = useMemo(() => {
    const points = [];
    // Cardinal crosshairs (Top, Bottom, Left, Right)
    points.push(new THREE.Vector3(0, 1.35, 0), new THREE.Vector3(0, 1.95, 0));
    points.push(new THREE.Vector3(0, -1.35, 0), new THREE.Vector3(0, -1.95, 0));
    points.push(new THREE.Vector3(1.35, 0, 0), new THREE.Vector3(1.95, 0, 0));
    points.push(new THREE.Vector3(-1.35, 0, 0), new THREE.Vector3(-1.95, 0, 0));

    // Outer extension markers
    points.push(new THREE.Vector3(0, 4.3, 0), new THREE.Vector3(0, 4.55, 0));
    points.push(new THREE.Vector3(0, -4.3, 0), new THREE.Vector3(0, -4.55, 0));
    points.push(new THREE.Vector3(4.3, 0, 0), new THREE.Vector3(4.55, 0, 0));
    points.push(new THREE.Vector3(-4.3, 0, 0), new THREE.Vector3(-4.55, 0, 0));

    return new THREE.BufferGeometry().setFromPoints(points);
  }, []);

  // Intercardinal 45-degree angle ticks
  const intercardinalGeom = useMemo(() => {
    const points = [];
    const dist = 3.6;
    const len = 0.18;
    const angles = [Math.PI / 4, (Math.PI * 3) / 4, (Math.PI * 5) / 4, (Math.PI * 7) / 4];

    angles.forEach((ang) => {
      const x1 = Math.cos(ang) * dist;
      const y1 = Math.sin(ang) * dist;
      const x2 = Math.cos(ang) * (dist + len);
      const y2 = Math.sin(ang) * (dist + len);
      points.push(new THREE.Vector3(x1, y1, 0), new THREE.Vector3(x2, y2, 0));
    });

    return new THREE.BufferGeometry().setFromPoints(points);
  }, []);

  useFrame((clockState, delta) => {
    let mult = 1.0;
    if (state === 'PROCESSING') mult = 3.0;
    else if (state === 'EXECUTING') mult = 2.5;
    else if (state === 'ERROR' || state === 'DISCONNECTED') mult = 0.3;

    if (crosshairRef.current) {
      crosshairRef.current.rotation.z += delta * 0.05 * mult;
    }
    if (bracketsRef.current) {
      bracketsRef.current.rotation.z -= delta * 0.03 * mult;
    }
  });

  return (
    <group position={[0, 0, 0]}>
      {/* Precision Crosshairs */}
      <group ref={crosshairRef} position={[0, 0, 0.02]}>
        <lineSegments geometry={crosshairGeom}>
          <lineBasicMaterial
            color={primaryColor}
            transparent
            opacity={state === 'DISCONNECTED' ? 0.35 : 0.85}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </lineSegments>
      </group>

      {/* 45-Degree Angular Calibration Ticks */}
      <group ref={bracketsRef} position={[0, 0, -0.02]}>
        <lineSegments geometry={intercardinalGeom}>
          <lineBasicMaterial
            color={turquoiseColor}
            transparent
            opacity={state === 'DISCONNECTED' ? 0.25 : 0.7}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </lineSegments>

        {/* 4 Corner Targeting Box Brackets */}
        {[
          [2.6, 2.6],
          [-2.6, 2.6],
          [-2.6, -2.6],
          [2.6, -2.6],
        ].map(([bx, by], idx) => (
          <group key={idx} position={[bx, by, 0]}>
            <mesh>
              <ringGeometry args={[0.04, 0.06, 4]} />
              <meshBasicMaterial
                color={primaryColor}
                transparent
                opacity={0.8}
                side={THREE.DoubleSide}
                blending={THREE.AdditiveBlending}
              />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
