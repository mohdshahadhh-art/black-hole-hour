"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { stage, COLORS, HOUR_NAMES, easeBackOut, easeOut } from "@/lib/stage";

const MARK_COUNT = 24;
const KNURL_COUNT = 20;

function buildDialTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.48;

  // Metallic silver-ivory enamel dial gradient
  const grad = ctx.createRadialGradient(cx - 40, cy - 40, r * 0.08, cx, cy, r);
  grad.addColorStop(0, "#FAF9F5");
  grad.addColorStop(0.72, "#ECEBE4");
  grad.addColorStop(1, "#C8C9CE");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric guilloche rings
  ctx.strokeStyle = "rgba(10, 12, 18, 0.05)";
  ctx.lineWidth = 1;
  for (let rr = r * 0.15; rr < r * 0.85; rr += 8) {
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Outer railroad minute track (Image 2 horological detail)
  ctx.strokeStyle = "#101218";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.91, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2 - Math.PI / 2;
    const inner = i % 5 === 0 ? r * 0.845 : r * 0.875;
    const outer = r * 0.91;
    ctx.lineWidth = i % 5 === 0 ? 3 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
    ctx.stroke();
  }

  // Classic Roman / Serif numerals
  const numerals = [
    "XXIV", "II", "IV", "VI", "VIII", "X",
    "XII", "XIV", "XVI", "XVIII", "XX", "XXII",
  ];
  ctx.fillStyle = "#0B0D12";
  ctx.font = '500 36px "Bodoni Moda", Georgia, serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const nr = r * 0.72;
    const x = cx + Math.cos(angle) * nr;
    const y = cy + Math.sin(angle) * nr;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.PI / 2);
    ctx.fillText(numerals[i], 0, 0);
    ctx.restore();
  }

  // Recessed 6 o'clock sub-dial (Image 2 detail!)
  const subY = cy + r * 0.37;
  const subR = r * 0.21;
  ctx.fillStyle = "#E4E3DC";
  ctx.beginPath();
  ctx.arc(cx, subY, subR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#101218";
  ctx.lineWidth = 2;
  ctx.stroke();

  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isMaj = i % 5 === 0;
    const iR = isMaj ? subR * 0.78 : subR * 0.86;
    ctx.lineWidth = isMaj ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * iR, subY + Math.sin(a) * iR);
    ctx.lineTo(cx + Math.cos(a) * subR * 0.96, subY + Math.sin(a) * subR * 0.96);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(11, 13, 18, 0.65)";
  ctx.font = '500 15px "IBM Plex Mono", monospace';
  ctx.fillText("XXV · CHRONO", cx, cy - r * 0.28);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createMetallicStudioEnv(gl: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(gl);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color("#0B0C12");

  // High-contrast studio softboxes for crisp chrome/steel reflections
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
  const { gl, size } = useThree();
  const rootRef = useRef<THREE.Group>(null);
  const watchRef = useRef<THREE.Group>(null);
  const hourHandRef = useRef<THREE.Mesh>(null);
  const minHandRef = useRef<THREE.Mesh>(null);
  const secHandRef = useRef<THREE.Mesh>(null);
  const subHandRef = useRef<THREE.Mesh>(null);
  const marksRef = useRef<THREE.InstancedMesh>(null);
  const knurlRef = useRef<THREE.InstancedMesh>(null);
  const mark25Ref = useRef<THREE.Mesh>(null);
  const pivotDotRef = useRef<THREE.Mesh>(null);

  const clockSecondsRef = useRef(0);
  const dummyRef = useRef(new THREE.Object3D());
  const projVecRef = useRef(new THREE.Vector3());
  const targetPosRef = useRef(new THREE.Vector3(2.2, 0, 0));
  const currentPosRef = useRef(new THREE.Vector3(2.2, 4.5, 0));
  const envTexRef = useRef<THREE.Texture | null>(null);

  useEffect(() => {
    const envTex = createMetallicStudioEnv(gl);
    envTexRef.current = envTex;
    return () => {
      envTex.dispose();
      envTexRef.current = null;
    };
  }, [gl]);

  const dialTexture = useMemo(() => {
    void fontsReady;
    if (typeof document === "undefined") return null;
    return buildDialTexture();
  }, [fontsReady]);

  useEffect(() => {
    return () => {
      dialTexture?.dispose();
    };
  }, [dialTexture]);

  // Stepped, double-beveled metallic pocket-watch case (Image 2 profile)
  const caseGeometry = useMemo(() => {
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.0, -0.28),
      new THREE.Vector2(1.38, -0.28),
      new THREE.Vector2(1.72, -0.20),
      new THREE.Vector2(1.88, -0.08),
      new THREE.Vector2(1.94, 0.02),
      new THREE.Vector2(1.90, 0.14),
      new THREE.Vector2(1.82, 0.22),
      new THREE.Vector2(1.74, 0.28),
      new THREE.Vector2(1.62, 0.28),
      new THREE.Vector2(1.58, 0.14),
      new THREE.Vector2(1.56, 0.08),
      new THREE.Vector2(0.0, 0.08),
    ];
    const geom = new THREE.LatheGeometry(pts, 72);
    geom.rotateX(Math.PI / 2);
    return geom;
  }, []);

  // Spade / Breguet-style horological hands
  const { hourHandGeo, minHandGeo, secHandGeo } = useMemo(() => {
    const makeSpadeHand = (len: number, width: number) => {
      const shape = new THREE.Shape();
      shape.moveTo(-width * 0.7, -0.16);
      shape.lineTo(width * 0.7, -0.16);
      shape.lineTo(width * 0.5, len * 0.58);
      shape.lineTo(width * 1.4, len * 0.72);
      shape.lineTo(0, len);
      shape.lineTo(-width * 1.4, len * 0.72);
      shape.lineTo(-width * 0.5, len * 0.58);
      shape.closePath();

      return new THREE.ExtrudeGeometry(shape, {
        depth: 0.026,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.006,
        bevelSegments: 2,
      });
    };

    const baseLen = 0.8;
    return {
      hourHandGeo: makeSpadeHand(baseLen, 0.044),
      minHandGeo: makeSpadeHand(baseLen * 1.56, 0.03),
      secHandGeo: new THREE.BoxGeometry(0.016, 1.38, 0.012),
    };
  }, []);

  // Polished Chrome / Brushed Steel metallic material
  const chromeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const darkSteelMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const dialMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const glassMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const chromeMat = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: "#E4E6EC",
      metalness: 1.0,
      roughness: 0.14,
      envMapIntensity: 1.65,
      transparent: true,
      opacity: 1,
    });
  }, []);

  const darkSteelMat = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: "#151822",
      metalness: 0.9,
      roughness: 0.22,
      envMapIntensity: 1.4,
      transparent: true,
      opacity: 1,
    });
  }, []);

  const aurumMat = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: COLORS.aurum,
      emissive: COLORS.aurum,
      emissiveIntensity: 0.65,
      metalness: 0.9,
      roughness: 0.15,
    });
  }, []);

  useEffect(() => {
    chromeMatRef.current = chromeMat;
    darkSteelMatRef.current = darkSteelMat;
  }, [chromeMat, darkSteelMat]);

  useFrame((state, delta) => {
    if (envTexRef.current && state.scene.environment !== envTexRef.current) {
      state.scene.environment = envTexRef.current;
    }

    const dummy = dummyRef.current;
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

    // Clock only appears in Act 3
    const clockVis = stage.clockVisible;
    const watchOpacity = clockVis;
    if (chromeMatRef.current) chromeMatRef.current.opacity = watchOpacity;
    if (darkSteelMatRef.current) darkSteelMatRef.current.opacity = watchOpacity;
    if (dialMatRef.current) dialMatRef.current.opacity = watchOpacity;
    if (glassMatRef.current) glassMatRef.current.opacity = 0.22 * watchOpacity;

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
      watchRef.current.visible = watchOpacity > 0.01;
    }

    // Knurled crown fluting around top winding stem (Image 2 detail)
    if (knurlRef.current) {
      for (let i = 0; i < KNURL_COUNT; i++) {
        const a = (i / KNURL_COUNT) * Math.PI * 2;
        dummy.position.set(Math.cos(a) * 0.21, 2.22, Math.sin(a) * 0.21);
        dummy.rotation.set(0, -a, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        knurlRef.current.setMatrixAt(i, dummy.matrix);
      }
      knurlRef.current.instanceMatrix.needsUpdate = true;
    }

    if (rootRef.current && stage.clockVisible >= 0.5) {
      rootRef.current.getWorldPosition(projVec);
      projVec.project(cam);
      stage.clockCenterNDC.x = projVec.x;
      stage.clockCenterNDC.y = projVec.y;
    }

    // Real-time ticking hands + sub-dial second hand
    clockSecondsRef.current += dt * stage.time;
    const sec = clockSecondsRef.current;
    if (secHandRef.current) secHandRef.current.rotation.z = -(sec * 0.6);
    if (subHandRef.current) subHandRef.current.rotation.z = -(sec * 1.05);
    if (minHandRef.current) minHandRef.current.rotation.z = -(sec * 0.14);
    if (hourHandRef.current) hourHandRef.current.rotation.z = -(sec * 0.14) / 12 - 0.8;

    // 24 metallic hour indices + 25th accent mark
    const totalSlots = 24 + stage.born;
    if (marksRef.current) {
      for (let i = 0; i < MARK_COUNT; i++) {
        const baseAngle = -(i / totalSlots) * Math.PI * 2 + Math.PI / 2;
        const radius = 1.42;
        dummy.position.set(Math.cos(baseAngle) * radius, Math.sin(baseAngle) * radius, 0.115);
        dummy.rotation.set(0, 0, baseAngle - Math.PI / 2);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        marksRef.current.setMatrixAt(i, dummy.matrix);
      }
      marksRef.current.instanceMatrix.needsUpdate = true;
    }

    if (mark25Ref.current) {
      if (stage.born <= 0.01 || watchOpacity <= 0.01) {
        mark25Ref.current.visible = false;
      } else {
        mark25Ref.current.visible = true;
        const popT = easeBackOut(stage.born);
        const angle25 = -(24 / totalSlots) * Math.PI * 2 + Math.PI / 2;
        const r25 = 1.42;
        mark25Ref.current.position.set(
          Math.cos(angle25) * r25,
          Math.sin(angle25) * r25,
          0.13 + (1 - popT) * 0.4
        );
        mark25Ref.current.rotation.set(0, 0, angle25 - Math.PI / 2);
        mark25Ref.current.scale.setScalar(Math.max(0.01, popT));
      }
    }

    if (pivotDotRef.current) {
      const mat = pivotDotRef.current.material as THREE.MeshStandardMaterial;
      mat.color.set("#E4E6EC");
      mat.metalness = 1;
      mat.roughness = 0.1;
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
      <directionalLight position={[4, 6, 5]} intensity={2.1} color="#FFFFFF" />
      <directionalLight position={[-5, -2, -3]} intensity={1.1} color="#5E4BFF" />

      <group ref={rootRef}>
        <group ref={watchRef}>
          {/* Stepped Chrome/Steel Case */}
          <mesh geometry={caseGeometry} material={chromeMat} />

          {/* Winding stem + Knurled Crown + Oval Bow Ring (Image 2 style) */}
          <mesh position={[0, 1.98, 0]} material={chromeMat}>
            <cylinderGeometry args={[0.13, 0.16, 0.28, 28]} />
          </mesh>
          <mesh position={[0, 2.22, 0]} material={chromeMat}>
            <cylinderGeometry args={[0.21, 0.21, 0.16, 28]} />
          </mesh>
          <instancedMesh
            ref={knurlRef}
            args={[undefined, chromeMat, KNURL_COUNT]}
            frustumCulled={false}
          >
            <boxGeometry args={[0.024, 0.165, 0.024]} />
          </instancedMesh>
          <mesh position={[0, 2.38, 0]} scale={[1.38, 0.9, 1]} material={chromeMat}>
            <torusGeometry args={[0.24, 0.042, 14, 36]} />
          </mesh>

          {/* Enamel Dial Disc */}
          <mesh position={[0, 0, 0.09]}>
            <circleGeometry args={[1.56, 72]} />
            <meshStandardMaterial
              ref={dialMatRef}
              map={dialTexture}
              roughness={0.42}
              metalness={0.18}
              transparent
              opacity={1}
            />
          </mesh>

          {/* 24 Dark Steel Hour Indices */}
          <instancedMesh
            ref={marksRef}
            args={[undefined, darkSteelMat, MARK_COUNT]}
            frustumCulled={false}
          >
            <boxGeometry args={[0.036, 0.14, 0.024]} />
          </instancedMesh>

          {/* 25th Mark */}
          <mesh ref={mark25Ref} material={aurumMat} visible={false}>
            <boxGeometry args={[0.052, 0.19, 0.036]} />
          </mesh>

          {/* 3D Spade Hands + Thin Sweeping Second Hand + Sub-dial Hand */}
          <mesh
            ref={hourHandRef}
            geometry={hourHandGeo}
            material={darkSteelMat}
            position={[0, 0, 0.135]}
          />
          <mesh
            ref={minHandRef}
            geometry={minHandGeo}
            material={darkSteelMat}
            position={[0, 0, 0.17]}
          />
          <mesh
            ref={secHandRef}
            geometry={secHandGeo}
            material={aurumMat}
            position={[0, 0.25, 0.2]}
          />
          <mesh
            ref={subHandRef}
            position={[0, -0.58, 0.12]}
            material={darkSteelMat}
          >
            <boxGeometry args={[0.016, 0.26, 0.012]} />
          </mesh>

          {/* Metallic Center Pinion Cap */}
          <mesh ref={pivotDotRef} position={[0, 0, 0.215]}>
            <cylinderGeometry args={[0.075, 0.085, 0.03, 24]} />
            <meshStandardMaterial color="#E4E6EC" metalness={1} roughness={0.1} />
          </mesh>

          {/* Specular Glass Crystal */}
          <mesh position={[0, 0, 0.24]}>
            <circleGeometry args={[1.57, 64]} />
            <meshStandardMaterial
              ref={glassMatRef}
              color="#FFFFFF"
              transparent
              opacity={0.22}
              roughness={0.04}
              metalness={0.25}
              envMapIntensity={2.0}
              depthWrite={false}
            />
          </mesh>
        </group>
      </group>
    </>
  );
}
