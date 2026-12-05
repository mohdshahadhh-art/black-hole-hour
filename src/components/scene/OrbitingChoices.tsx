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

    // Fade in/out across Chapter 5
    const fadeIn = Math.min(1, Math.max(0, (p - 0.66) / 0.05));
    const fadeOut = Math.min(1, Math.max(0, (0.85 - p) / 0.04));
    const strength = fadeIn * fadeOut;

    // Center on clock slot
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
      const s = strength * (isHovered ? 1.28 : isSelected ? 1.18 : 1.0);
      body.scale.setScalar(Math.max(0.001, s));

      // Project to NDC to detect pointer proximity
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
          {/* Mini clock body */}
          <mesh>
            <cylinderGeometry args={[0.32, 0.32, 0.08, 32]} />
            <meshStandardMaterial
              color={choice.tint}
              metalness={0.5}
              roughness={0.35}
              emissive={choice.tint}
              emissiveIntensity={0.18}
            />
          </mesh>
          {/* Mini dial face */}
          <mesh position={[0, 0, 0.045]}>
            <circleGeometry args={[0.27, 28]} />
            <meshStandardMaterial color="#F2EEE6" roughness={0.7} />
          </mesh>
          {/* Mini hand */}
          <mesh position={[0, 0.06, 0.055]}>
            <boxGeometry args={[0.02, 0.14, 0.01]} />
            <meshStandardMaterial color="#14171C" />
          </mesh>
        </group>
      ))}
    </group>
  );
}
