"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useAnimations, useGLTF } from "@react-three/drei";
import { stage, HOUR_NAMES, easeOut } from "@/lib/stage";

function createMetallicStudioEnv(gl: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(gl);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color("#0B0C12");

  const stripGeo = new THREE.PlaneGeometry(14, 3.2);
  const bigGeo = new THREE.PlaneGeometry(12, 12);

  const panels: Array<{
    geo: THREE.PlaneGeometry;
    pos: [number, number, number];
    rot: [number, number, number];
    col: string;
  }> = [
    { geo: bigGeo, pos: [0, 7, 0], rot: [Math.PI / 2, 0, 0], col: "#FFFFFF" },
    { geo: bigGeo, pos: [0, -7, 0], rot: [-Math.PI / 2, 0, 0], col: "#141620" },
    { geo: stripGeo, pos: [7, 2, 2], rot: [0, -Math.PI / 2, 0], col: "#F4F2FA" },
    { geo: stripGeo, pos: [-7, 1, 2], rot: [0, Math.PI / 2, 0], col: "#8C84FF" },
    { geo: stripGeo, pos: [0, 3, 7], rot: [0, Math.PI, 0], col: "#FFFFFF" },
    { geo: stripGeo, pos: [0, -2, 7], rot: [0, Math.PI, 0], col: "#FF6B9D" },
    { geo: bigGeo, pos: [0, 0, -7], rot: [0, 0, 0], col: "#1A1828" },
  ];

  panels.forEach((p) => {
    const mat = new THREE.MeshBasicMaterial({ color: p.col, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(p.geo, mat);
    mesh.position.set(...p.pos);
    mesh.rotation.set(...p.rot);
    envScene.add(mesh);
  });

  const rt = pmrem.fromScene(envScene, 0.02);
  stripGeo.dispose();
  bigGeo.dispose();
  pmrem.dispose();
  return rt.texture;
}

export function BrassClock({ fontsReady }: { fontsReady: boolean }) {
  void fontsReady;
  const { gl, size } = useThree();
  const rootRef = useRef<THREE.Group>(null);
  const watchRef = useRef<THREE.Group>(null);

  const projVecRef = useRef(new THREE.Vector3());
  const targetPosRef = useRef(new THREE.Vector3(0, 0, 0));
  const currentPosRef = useRef(new THREE.Vector3(0, 4.5, 0));
  const envTexRef = useRef<THREE.Texture | null>(null);

  const gltf = useGLTF("/models/pocket_watch.glb");
  const { actions } = useAnimations(gltf.animations, watchRef);

  // Build procedural metallic studio environment once
  useEffect(() => {
    const envTex = createMetallicStudioEnv(gl);
    envTexRef.current = envTex;
    return () => {
      envTex.dispose();
      envTexRef.current = null;
    };
  }, [gl]);

  // Normalize GLB scale, center, and clone materials for smooth opacity fade
  const { watchScene, watchScale, watchOffset, watchMaterials } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const mats: THREE.Material[] = [];

    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => {
            const c = m.clone();
            c.transparent = true;
            mats.push(c);
            return c;
          });
        } else if (mesh.material) {
          const c = mesh.material.clone();
          c.transparent = true;
          mats.push(c);
          mesh.material = c;
        }
      }
    });

    const box = new THREE.Box3().setFromObject(clone);
    const boxSize = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(boxSize);
    box.getCenter(center);

    const maxDim = Math.max(boxSize.x, boxSize.y, boxSize.z, 0.001);
    const scale = 3.85 / maxDim;

    return {
      watchScene: clone,
      watchScale: scale,
      watchOffset: new THREE.Vector3(
        -center.x * scale,
        -center.y * scale,
        -center.z * scale
      ),
      watchMaterials: mats,
    };
  }, [gltf.scene]);

  useEffect(() => {
    return () => {
      watchMaterials.forEach((m) => m.dispose());
    };
  }, [watchMaterials]);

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
    if (envTexRef.current && state.scene.environment !== envTexRef.current) {
      state.scene.environment = envTexRef.current;
    }

    const projVec = projVecRef.current;
    const targetPos = targetPosRef.current;
    const currentPos = currentPosRef.current;
    const cam = state.camera;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();
    const p = stage.p;
    const isPhone = stage.isPhone;

    let activeSlot = stage.slots.clock;
    if (p >= 0.146 && p < 0.7) activeSlot = stage.slots.hole;
    else if (p >= 0.7 && p < 0.82) activeSlot = stage.slots.orbit;
    else if (p >= 0.82 && p < 0.93) activeSlot = stage.slots.pack;
    else if (p >= 0.93) activeSlot = stage.slots.finish;

    const vFov = (40 * Math.PI) / 180;
    const camZ = 11 + Math.cos(p * Math.PI * 10) * 0.5;
    const visibleHeight = 2 * Math.tan(vFov / 2) * camZ;
    const visibleWidth = visibleHeight * (size.width / Math.max(size.height, 1));

    if (activeSlot && activeSlot.width > 0 && activeSlot.height > 0) {
      const cx = activeSlot.x + activeSlot.width / 2;
      const cy = activeSlot.y + activeSlot.height / 2;
      const nx = cx / Math.max(size.width, 1) - 0.5;
      const ny = -(cy / Math.max(size.height, 1) - 0.5);
      targetPos.set(nx * visibleWidth, ny * visibleHeight, 0);
    } else {
      targetPos.set(0, isPhone ? 1.0 : 0, 0);
    }

    const introDropY = (1 - easeOut(stage.introProgress)) * 4.5;
    targetPos.y += introDropY;

    const lerpRate = 1 - Math.pow(0.001, dt);
    currentPos.lerp(targetPos, lerpRate);

    const targetCamX = stage.pointer.x * 0.25;
    const targetCamY = stage.pointer.y * 0.15;
    cam.position.x += (targetCamX - cam.position.x) * 0.08;
    cam.position.y += (targetCamY - cam.position.y) * 0.08;
    cam.position.z = camZ;
    cam.lookAt(0, 0, 0);

    // Clock only appears in Act 3 (after Sun -> Black Hole collapses)
    const clockVis = stage.clockVisible;
    watchMaterials.forEach((m) => {
      m.opacity = clockVis;
    });

    // 3D rotatable inertia
    if (!stage.isDraggingClock) {
      stage.clockVelX *= Math.pow(0.08, dt);
      stage.clockVelY *= Math.pow(0.08, dt);
      stage.clockRotX += stage.clockVelX * dt;
      stage.clockRotY += stage.clockVelY * dt;
      stage.clockRotY += Math.sin(t * 0.45) * 0.0018;
    }

    if (rootRef.current) {
      rootRef.current.visible = clockVis > 0.01;
      rootRef.current.position.set(currentPos.x, currentPos.y, currentPos.z);
      rootRef.current.rotation.x = stage.clockRotX;
      rootRef.current.rotation.y = stage.clockRotY;

      const baseScale = isPhone ? 0.78 : 1.08;
      const popScale = easeOut(clockVis);
      const velSmear = Math.min(0.12, Math.abs(stage.vel) * 0.8);
      rootRef.current.scale.set(
        baseScale * popScale * (1 - velSmear * 0.3),
        baseScale * popScale * (1 + velSmear),
        baseScale * popScale
      );
    }

    if (watchRef.current) {
      watchRef.current.rotation.z = stage.clockAngle;
      watchRef.current.visible = clockVis > 0.01;
    }

    if (rootRef.current && stage.clockVisible >= 0.5) {
      rootRef.current.getWorldPosition(projVec);
      projVec.project(cam);
      stage.clockCenterNDC.x = projVec.x;
      stage.clockCenterNDC.y = projVec.y;
    }

    // Hover labels
    if (!stage.isDraggingClock && stage.pointer.active) {
      const dx = stage.pointer.x - stage.clockCenterNDC.x;
      const dy = (stage.pointer.y - stage.clockCenterNDC.y) * (size.height / Math.max(size.width, 1));
      const dist = Math.hypot(dx, dy);

      if (dist < 0.16) {
        const ang = Math.atan2(dy, dx);
        const norm = ((-ang + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2);
        if (dist > 0.08 && dist < 0.15) {
          if (stage.born > 0.8 && norm > 23.5 / 25) {
            stage.hoverLabel = "Your 25th hour";
            stage.hoverKind = "gold";
          } else {
            const idx = Math.floor(norm * 24) % 24;
            stage.hoverLabel = HOUR_NAMES[idx];
            stage.hoverKind = "mark";
          }
        } else if (stage.clockVisible > 0.5) {
          stage.hoverLabel = "Drag to rotate 3D";
          stage.hoverKind = "clock";
        } else {
          stage.hoverLabel = "";
          stage.hoverKind = "default";
        }
      } else if (stage.hoverKind === "clock" || stage.hoverKind === "mark" || stage.hoverKind === "gold") {
        stage.hoverLabel = "";
        stage.hoverKind = "default";
      }
    }
  });

  return (
    <>
      <directionalLight position={[4, 6, 5]} intensity={2.2} color="#FFFFFF" />
      <directionalLight position={[-5, -2, -3]} intensity={1.1} color="#5E4BFF" />

      <group ref={rootRef}>
        <group ref={watchRef}>
          <primitive
            object={watchScene}
            scale={watchScale}
            position={[watchOffset.x, watchOffset.y, watchOffset.z]}
          />
        </group>
      </group>
    </>
  );
}

useGLTF.preload("/models/pocket_watch.glb");
