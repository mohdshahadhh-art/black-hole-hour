"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useAnimations, useGLTF } from "@react-three/drei";
import { stage } from "@/lib/stage";

export function Astronaut() {
  const groupRef = useRef<THREE.Group>(null);
  const modelWrapRef = useRef<THREE.Group>(null);
  const projVecRef = useRef(new THREE.Vector3());

  const gltf = useGLTF("/models/astronaut.glb");
  const { actions } = useAnimations(gltf.animations, modelWrapRef);

  // Normalize GLB scale & center around origin
  const { clonedScene, normScale, centerOffset } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const targetHeight = 1.65;
    const scale = targetHeight / maxDim;

    return {
      clonedScene: clone,
      normScale: scale,
      centerOffset: new THREE.Vector3(
        -center.x * scale,
        -center.y * scale,
        -center.z * scale
      ),
    };
  }, [gltf.scene]);

  // Play embedded animation if present
  useEffect(() => {
    const firstKey = Object.keys(actions)[0];
    if (firstKey && actions[firstKey]) {
      actions[firstKey]?.reset().fadeIn(0.4).play();
    }
    return () => {
      if (firstKey && actions[firstKey]) {
        actions[firstKey]?.fadeOut(0.3);
      }
    };
  }, [actions]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();
    const p = stage.p;
    const grp = groupRef.current;
    if (!grp) return;

    const isPhone = stage.isPhone;
    const baseScale = isPhone ? 0.72 : 1.0;

    // Original base position across the 3 acts
    let targetX = isPhone ? -1.35 : -2.85;
    let targetY = isPhone ? 1.85 : -1.2;
    let targetZ = 1.6;

    if (p >= 0.28 && p < 0.64) {
      targetX = isPhone ? -1.2 : -2.35;
      targetY = isPhone ? 1.55 : -0.65;
      targetZ = 2.1;
    } else if (p >= 0.64) {
      const k = Math.min(1, (p - 0.64) / 0.25);
      targetX = THREE.MathUtils.lerp(isPhone ? -1.2 : -2.35, isPhone ? 1.25 : 2.95, k);
      targetY = THREE.MathUtils.lerp(isPhone ? 1.55 : -0.65, isPhone ? 1.75 : -0.85, k);
      targetZ = 1.65;
    }

    // Slow spring-back physics after being hit by the mouse
    const hit = stage.astronautHit;
    const springK = 1.35;  // gentle slow return
    const damping = 2.15;  // smooth zero-G drag

    hit.vx += (-springK * hit.ox - damping * hit.vx) * dt;
    hit.vy += (-springK * hit.oy - damping * hit.vy) * dt;
    hit.vz += (-springK * hit.oz - damping * hit.vz) * dt;
    hit.ox += hit.vx * dt;
    hit.oy += hit.vy * dt;
    hit.oz += hit.vz * dt;

    hit.vrx += (-springK * hit.rx - damping * hit.vrx) * dt;
    hit.vry += (-springK * hit.ry - damping * hit.vry) * dt;
    hit.vrz += (-springK * hit.rz - damping * hit.vrz) * dt;
    hit.rx += hit.vrx * dt;
    hit.ry += hit.vry * dt;
    hit.rz += hit.vrz * dt;

    const floatX = Math.sin(t * 0.62) * 0.14 + stage.pointer.x * 0.16;
    const floatY = Math.cos(t * 0.78) * 0.18 + stage.pointer.y * 0.14;

    const lerpRate = 1 - Math.pow(0.01, dt);
    grp.position.x = THREE.MathUtils.lerp(grp.position.x, targetX + floatX, lerpRate) + hit.ox * dt * 12;
    grp.position.y = THREE.MathUtils.lerp(grp.position.y, targetY + floatY, lerpRate) + hit.oy * dt * 12;
    grp.position.z = THREE.MathUtils.lerp(grp.position.z, targetZ, lerpRate) + hit.oz * dt * 12;

    // Clamp direct offset cleanly so he settles back to exact original position
    grp.position.x = targetX + floatX + hit.ox;
    grp.position.y = targetY + floatY + hit.oy;
    grp.position.z = targetZ + hit.oz;

    const pullTilt = -0.12 - stage.hole * 0.18 + Math.sin(t * 0.45) * 0.08;
    grp.rotation.z = pullTilt + hit.rz;
    grp.rotation.y = 0.35 + Math.sin(t * 0.38) * 0.2 + stage.pointer.x * 0.22 + hit.ry;
    grp.rotation.x = 0.08 + Math.cos(t * 0.5) * 0.06 + stage.pointer.y * 0.14 + hit.rx;
    grp.scale.setScalar(baseScale);

    // Project astronaut center to NDC for mouse hit detection
    grp.getWorldPosition(projVecRef.current);
    projVecRef.current.project(state.camera);
    stage.astronautCenterNDC.x = projVecRef.current.x;
    stage.astronautCenterNDC.y = projVecRef.current.y;
  });

  return (
    <group ref={groupRef} position={[-2.8, -1.2, 1.6]}>
      <group ref={modelWrapRef}>
        <primitive
          object={clonedScene}
          scale={normScale}
          position={[centerOffset.x, centerOffset.y, centerOffset.z]}
        />
      </group>
    </group>
  );
}

useGLTF.preload("/models/astronaut.glb");
