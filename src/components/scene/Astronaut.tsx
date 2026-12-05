"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { stage } from "@/lib/stage";

export function Astronaut() {
  const groupRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const { size } = useThree();

  const suitMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#DCDDE2",
        roughness: 0.55,
        metalness: 0.15,
      }),
    []
  );

  const jointMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#1B1C20",
        roughness: 0.7,
        metalness: 0.25,
      }),
    []
  );

  const visorMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#050506",
        roughness: 0.08,
        metalness: 0.92,
      }),
    []
  );

  const hudMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#FFFFFF",
      }),
    []
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();
    const p = stage.p;
    const grp = groupRef.current;
    if (!grp) return;

    const isPhone = stage.isPhone;
    const baseScale = isPhone ? 0.36 : 0.52;

    // Position astronaut smoothly across the scroll journey
    // Ch1: bottom-left drift; Ch2-4: drawn closer to the horizon; Ch5-7: floating near planets
    let targetX = isPhone ? -1.35 : -2.65;
    let targetY = isPhone ? 1.95 : -1.15;
    let targetZ = 1.4;

    if (p >= 0.146 && p < 0.382) {
      const k = (p - 0.146) / (0.382 - 0.146);
      targetX = THREE.MathUtils.lerp(isPhone ? -1.35 : -2.65, isPhone ? -1.1 : -2.1, k);
      targetY = THREE.MathUtils.lerp(isPhone ? 1.95 : -1.15, -0.65, k);
      targetZ = THREE.MathUtils.lerp(1.4, 2.0, k);
    } else if (p >= 0.382 && p < 0.7) {
      // Suspended near the event horizon, leaning toward the pull
      targetX = isPhone ? -1.15 : -2.25;
      targetY = isPhone ? 1.65 : -0.55;
      targetZ = 2.15;
    } else if (p >= 0.7) {
      const k = (p - 0.7) / 0.3;
      targetX = THREE.MathUtils.lerp(isPhone ? -1.15 : -2.25, isPhone ? 1.25 : 2.75, k);
      targetY = THREE.MathUtils.lerp(isPhone ? 1.65 : -0.55, isPhone ? 1.85 : -0.95, k);
      targetZ = 1.5;
    }

    // Zero-G float + pointer reaction
    const floatX = Math.sin(t * 0.55) * 0.14 + stage.pointer.x * 0.22;
    const floatY = Math.cos(t * 0.72) * 0.18 + stage.pointer.y * 0.16;

    const lerpRate = 1 - Math.pow(0.01, dt);
    grp.position.x = THREE.MathUtils.lerp(grp.position.x, targetX + floatX, lerpRate);
    grp.position.y = THREE.MathUtils.lerp(grp.position.y, targetY + floatY, lerpRate);
    grp.position.z = THREE.MathUtils.lerp(grp.position.z, targetZ, lerpRate);

    // Tilt toward the black hole pull
    const pullTilt = -0.28 - stage.hole * 0.24 + Math.sin(t * 0.4) * 0.08;
    grp.rotation.z = THREE.MathUtils.lerp(grp.rotation.z, pullTilt, lerpRate);
    grp.rotation.y = 0.42 + Math.sin(t * 0.35) * 0.18 + stage.pointer.x * 0.25;
    grp.rotation.x = 0.12 + stage.pointer.y * 0.15;
    grp.scale.setScalar(baseScale);

    // Articulated zero-G limb drift (slowed by time dilation near horizon!)
    const limbPhase = t * (0.6 + stage.time * 0.6);
    if (leftArmRef.current) {
      leftArmRef.current.rotation.z = 0.42 + Math.sin(limbPhase) * 0.12;
      leftArmRef.current.rotation.x = -0.35 + Math.cos(limbPhase * 0.8) * 0.1;
    }
    if (rightArmRef.current) {
      rightArmRef.current.rotation.z = -0.38 + Math.cos(limbPhase * 0.9) * 0.12;
      rightArmRef.current.rotation.x = -0.22 + Math.sin(limbPhase) * 0.1;
    }
    if (leftLegRef.current) {
      leftLegRef.current.rotation.x = 0.28 + Math.sin(limbPhase * 0.7) * 0.1;
    }
    if (rightLegRef.current) {
      rightLegRef.current.rotation.x = -0.18 + Math.cos(limbPhase * 0.7) * 0.1;
    }

    void size;
  });

  return (
    <group ref={groupRef} position={[-2.6, -1.1, 1.4]}>
      {/* Helmet */}
      <group position={[0, 0.78, 0]}>
        <mesh material={suitMat}>
          <sphereGeometry args={[0.31, 24, 24]} />
        </mesh>
        {/* Glossy obsidian visor */}
        <mesh position={[0, 0.02, 0.11]} material={visorMat}>
          <sphereGeometry args={[0.24, 24, 20]} />
        </mesh>
        {/* Two stark white HUD reflections like reference image 7 */}
        <mesh position={[-0.08, 0.05, 0.335]} material={hudMat}>
          <sphereGeometry args={[0.018, 10, 10]} />
        </mesh>
        <mesh position={[-0.03, 0.01, 0.34]} material={hudMat}>
          <sphereGeometry args={[0.013, 10, 10]} />
        </mesh>
      </group>

      {/* Torso */}
      <mesh position={[0, 0.22, 0]} material={suitMat}>
        <capsuleGeometry args={[0.25, 0.38, 10, 18]} />
      </mesh>
      {/* Chest control pack */}
      <mesh position={[0, 0.28, 0.24]} material={jointMat}>
        <boxGeometry args={[0.24, 0.2, 0.08]} />
      </mesh>
      {/* PLSS Life-Support Backpack */}
      <mesh position={[0, 0.28, -0.28]} material={suitMat}>
        <boxGeometry args={[0.42, 0.56, 0.22]} />
      </mesh>
      <mesh position={[0.1, 0.44, -0.4]} material={hudMat}>
        <boxGeometry args={[0.04, 0.04, 0.02]} />
      </mesh>

      {/* Left Arm */}
      <group ref={leftArmRef} position={[-0.31, 0.4, 0]}>
        <mesh position={[-0.04, -0.18, 0]} material={suitMat}>
          <capsuleGeometry args={[0.085, 0.28, 8, 12]} />
        </mesh>
        <mesh position={[-0.04, -0.4, 0.02]} material={jointMat}>
          <sphereGeometry args={[0.075, 12, 12]} />
        </mesh>
      </group>

      {/* Right Arm */}
      <group ref={rightArmRef} position={[0.31, 0.4, 0]}>
        <mesh position={[0.04, -0.18, 0]} material={suitMat}>
          <capsuleGeometry args={[0.085, 0.28, 8, 12]} />
        </mesh>
        <mesh position={[0.04, -0.4, 0.02]} material={jointMat}>
          <sphereGeometry args={[0.075, 12, 12]} />
        </mesh>
      </group>

      {/* Left Leg */}
      <group ref={leftLegRef} position={[-0.13, -0.12, 0]}>
        <mesh position={[0, -0.24, 0]} material={suitMat}>
          <capsuleGeometry args={[0.1, 0.34, 8, 12]} />
        </mesh>
        <mesh position={[0, -0.5, 0.05]} material={jointMat}>
          <boxGeometry args={[0.15, 0.12, 0.24]} />
        </mesh>
      </group>

      {/* Right Leg */}
      <group ref={rightLegRef} position={[0.13, -0.12, 0]}>
        <mesh position={[0, -0.24, 0]} material={suitMat}>
          <capsuleGeometry args={[0.1, 0.34, 8, 12]} />
        </mesh>
        <mesh position={[0, -0.5, 0.05]} material={jointMat}>
          <boxGeometry args={[0.15, 0.12, 0.24]} />
        </mesh>
      </group>
    </group>
  );
}
