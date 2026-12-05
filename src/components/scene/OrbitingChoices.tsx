"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { CHOICES, stage } from "@/lib/stage";

export function OrbitingChoices({
  onSelectChoice,
}: {
  onSelectChoice: (index: number, clientX: number, clientY: number) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const bodyRefs = useRef<Array<THREE.Group | null>>([]);
  const { camera, size } = useThree();
  const projVec = useMemo(() => new THREE.Vector3(), []);

  useFrame((state) => {
    const p = stage.p;
    const isVisible = p >= 0.66 && p <= 0.85 && !stage.isPhone;
    if (!groupRef.current) return;

    groupRef.current.visible = isVisible;
    if (!isVisible) return;

    const fadeIn = Math.min(1, Math.max(0, (p - 0.66) / 0.05));
    const fadeOut = Math.min(1, Math.max(0, (0.85 - p) / 0.04));
    const strength = fadeIn * fadeOut;

    const slot = stage.slots.orbit;
    const vFov = (40 * Math.PI) / 180;
    const camZ = camera.position.z;
    const visH = 2 * Math.tan(vFov / 2) * camZ;
    const visW = visH * (size.width / Math.max(size.height, 1));

    if (slot && slot.width > 0) {
      const cx = slot.x + slot.width / 2;
      const cy = slot.y + slot.height / 2;
      groupRef.current.position.set(
        (cx / Math.max(size.width, 1) - 0.5) * visW,
        -(cy / Math.max(size.height, 1) - 0.5) * visH,
        0
      );
    } else {
      groupRef.current.position.set(2.0, 0, 0);
    }

    const t = state.clock.getElapsedTime();
    let nearestIdx: number | null = null;
    let nearestDist = 0.14;

    CHOICES.forEach((_, idx) => {
      const body = bodyRefs.current[idx];
      if (!body) return;

      const baseAngle = (idx / CHOICES.length) * Math.PI * 2 + t * 0.24;
      const isHovered = stage.hoveredChoice === idx;
      const isSelected = stage.selectedChoice === idx;

      const radius = isHovered || isSelected ? 2.15 : 2.65;
      const x = Math.cos(baseAngle) * radius;
      const y = Math.sin(baseAngle) * radius * 0.68;
      const z = Math.sin(baseAngle * 1.5) * 0.45 + (isHovered ? 0.5 : 0);

      body.position.lerp(new THREE.Vector3(x, y, z), 0.12);
      body.rotation.y = t * 0.35 + idx;
      const s = strength * (isHovered ? 1.3 : isSelected ? 1.18 : 1.0);
      body.scale.setScalar(Math.max(0.001, s));

      body.getWorldPosition(projVec);
      projVec.project(camera);
      const dist = Math.hypot(
        projVec.x - stage.pointer.x,
        (projVec.y - stage.pointer.y) * (size.height / Math.max(size.width, 1))
      );
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestIdx = idx;
      }
    });

    if (nearestIdx !== null && stage.pointer.active) {
      stage.hoveredChoice = nearestIdx;
      stage.hoverLabel = CHOICES[nearestIdx].label;
      stage.hoverKind = "button";
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      {CHOICES.map((choice, idx) => (
        <group
          key={choice.id}
          ref={(el) => {
            bodyRefs.current[idx] = el;
          }}
          onClick={(e) => {
            e.stopPropagation();
            onSelectChoice(idx, e.clientX, e.clientY);
          }}
        >
          {/* Monochrome ringed planet body linked to time */}
          <mesh>
            <sphereGeometry args={[0.28, 24, 24]} />
            <meshStandardMaterial
              color={choice.tint}
              metalness={0.35}
              roughness={0.55}
              emissive={choice.tint}
              emissiveIntensity={0.12}
            />
          </mesh>
          {/* Planetary ring */}
          <mesh rotation={[Math.PI / 2.3, 0.25 * (idx % 2 === 0 ? 1 : -1), 0]}>
            <ringGeometry args={[0.38, 0.54, 40]} />
            <meshBasicMaterial
              color="#F2F2EE"
              transparent
              opacity={0.65}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
