"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { stage } from "@/lib/stage";

function makeSuitFabricTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#E4E5EA";
  ctx.fillRect(0, 0, size, size);

  // Horizontal ribbed pressure-suit folds & creases (Image 1 & 2)
  for (let y = 0; y < size; y += 10) {
    const shade = 210 + Math.sin(y * 0.35) * 28;
    ctx.fillStyle = `rgb(${shade},${shade},${shade + 4})`;
    ctx.fillRect(0, y, size, 5);
  }

  // Subtle vertical seam lines
  ctx.strokeStyle = "rgba(40, 42, 56, 0.25)";
  ctx.lineWidth = 2;
  for (let x = 64; x < size; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeMiniMoonTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#F7E7B8";
  ctx.fillRect(0, 0, size, size);

  let s = 55;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let i = 0; i < 45; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 4 + rand() * 18;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = rand() > 0.4 ? "rgba(175,145,95,0.4)" : "rgba(255,248,220,0.45)";
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function Astronaut() {
  const groupRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const leftShoulderRef = useRef<THREE.Group>(null);
  const leftForearmRef = useRef<THREE.Group>(null);
  const rightShoulderRef = useRef<THREE.Group>(null);
  const rightForearmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const orbRef = useRef<THREE.Mesh>(null);

  const { suitTex, moonTex } = useMemo(() => {
    if (typeof document === "undefined") {
      return { suitTex: null, moonTex: null };
    }
    return {
      suitTex: makeSuitFabricTexture(),
      moonTex: makeMiniMoonTexture(),
    };
  }, []);

  useEffect(() => {
    return () => {
      suitTex?.dispose();
      moonTex?.dispose();
    };
  }, [suitTex, moonTex]);

  const suitMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: suitTex,
        bumpMap: suitTex,
        bumpScale: 0.018,
        color: "#EAEBF0",
        roughness: 0.62,
        metalness: 0.12,
      }),
    [suitTex]
  );

  const darkTrimMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#151720",
        roughness: 0.48,
        metalness: 0.55,
      }),
    []
  );

  const chromeMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#D8DAE2",
        metalness: 0.95,
        roughness: 0.18,
      }),
    []
  );

  const visorMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#050508",
        roughness: 0.04,
        metalness: 0.98,
        envMapIntensity: 2.2,
      }),
    []
  );

  // Curved life-support hoses looping from PLSS backpack to chest (Image 2)
  const { leftHoseGeo, rightHoseGeo } = useMemo(() => {
    const leftCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.22, 0.36, -0.26),
      new THREE.Vector3(-0.42, 0.18, -0.14),
      new THREE.Vector3(-0.38, -0.04, 0.06),
      new THREE.Vector3(-0.18, 0.08, 0.24),
    ]);
    const rightCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.22, 0.36, -0.26),
      new THREE.Vector3(0.42, 0.18, -0.14),
      new THREE.Vector3(0.38, -0.04, 0.06),
      new THREE.Vector3(0.18, 0.08, 0.24),
    ]);
    return {
      leftHoseGeo: new THREE.TubeGeometry(leftCurve, 24, 0.022, 10, false),
      rightHoseGeo: new THREE.TubeGeometry(rightCurve, 24, 0.022, 10, false),
    };
  }, []);

  useEffect(() => {
    return () => {
      leftHoseGeo.dispose();
      rightHoseGeo.dispose();
    };
  }, [leftHoseGeo, rightHoseGeo]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();
    const p = stage.p;
    const grp = groupRef.current;
    if (!grp) return;

    const isPhone = stage.isPhone;
    const baseScale = isPhone ? 0.42 : 0.62;

    // Position astronaut smoothly across the 3 acts
    let targetX = isPhone ? -1.35 : -2.85;
    let targetY = isPhone ? 1.85 : -1.2;
    let targetZ = 1.6;

    if (p >= 0.28 && p < 0.64) {
      // Drifts gracefully near the black hole horizon
      targetX = isPhone ? -1.2 : -2.35;
      targetY = isPhone ? 1.55 : -0.65;
      targetZ = 2.1;
    } else if (p >= 0.64) {
      const k = Math.min(1, (p - 0.64) / 0.25);
      targetX = THREE.MathUtils.lerp(isPhone ? -1.2 : -2.35, isPhone ? 1.25 : 2.95, k);
      targetY = THREE.MathUtils.lerp(isPhone ? 1.55 : -0.65, isPhone ? 1.75 : -0.85, k);
      targetZ = 1.65;
    }

    // Smooth zero-G swimming/floating motion
    const floatX = Math.sin(t * 0.62) * 0.16 + stage.pointer.x * 0.24;
    const floatY = Math.cos(t * 0.78) * 0.2 + stage.pointer.y * 0.18;

    const lerpRate = 1 - Math.pow(0.01, dt);
    grp.position.x = THREE.MathUtils.lerp(grp.position.x, targetX + floatX, lerpRate);
    grp.position.y = THREE.MathUtils.lerp(grp.position.y, targetY + floatY, lerpRate);
    grp.position.z = THREE.MathUtils.lerp(grp.position.z, targetZ, lerpRate);

    // Expressive body tilt & roll
    const pullTilt = -0.14 - stage.hole * 0.22 + Math.sin(t * 0.45) * 0.09;
    grp.rotation.z = THREE.MathUtils.lerp(grp.rotation.z, pullTilt, lerpRate);
    grp.rotation.y = 0.36 + Math.sin(t * 0.38) * 0.22 + stage.pointer.x * 0.32;
    grp.rotation.x = 0.08 + Math.cos(t * 0.5) * 0.06 + stage.pointer.y * 0.18;
    grp.scale.setScalar(baseScale);

    // Head looks subtly toward pointer / black hole
    if (headRef.current) {
      headRef.current.rotation.y = THREE.MathUtils.lerp(
        headRef.current.rotation.y,
        stage.pointer.x * 0.35 + Math.sin(t * 0.5) * 0.08,
        lerpRate
      );
      headRef.current.rotation.x = THREE.MathUtils.lerp(
        headRef.current.rotation.x,
        -stage.pointer.y * 0.22 + Math.cos(t * 0.6) * 0.05,
        lerpRate
      );
    }

    // Halo ring gently pulses
    if (haloRef.current) {
      haloRef.current.rotation.z = t * 0.15;
    }

    // Articulated zero-G arm cradling & breathing motion (Image 1 pose!)
    const breath = t * (0.75 + stage.time * 0.75);
    if (leftShoulderRef.current) {
      leftShoulderRef.current.rotation.x = -0.82 + Math.sin(breath) * 0.09;
      leftShoulderRef.current.rotation.z = 0.22 + Math.cos(breath * 0.8) * 0.06;
    }
    if (leftForearmRef.current) {
      leftForearmRef.current.rotation.x = -0.68 + Math.cos(breath) * 0.08;
      leftForearmRef.current.rotation.y = 0.32;
    }
    if (rightShoulderRef.current) {
      rightShoulderRef.current.rotation.x = -0.82 + Math.cos(breath) * 0.09;
      rightShoulderRef.current.rotation.z = -0.22 - Math.sin(breath * 0.8) * 0.06;
    }
    if (rightForearmRef.current) {
      rightForearmRef.current.rotation.x = -0.68 + Math.sin(breath) * 0.08;
      rightForearmRef.current.rotation.y = -0.32;
    }

    // Gentle zero-G leg kick
    if (leftLegRef.current) {
      leftLegRef.current.rotation.x = 0.22 + Math.sin(breath * 0.7) * 0.14;
    }
    if (rightLegRef.current) {
      rightLegRef.current.rotation.x = -0.14 + Math.cos(breath * 0.7) * 0.14;
    }

    // Cradled glowing Moon/Time-Orb floating softly between cupped hands
    if (orbRef.current) {
      orbRef.current.rotation.y = t * 0.35;
      orbRef.current.position.y = 0.18 + Math.sin(breath * 1.2) * 0.025;
    }
  });

  return (
    <group ref={groupRef} position={[-2.8, -1.2, 1.6]}>
      {/* Head + Helmet + Halo Ring (Image 1 & 2) */}
      <group ref={headRef} position={[0, 0.78, 0.02]}>
        {/* Halo ring framing the helmet (Image 2) */}
        <mesh ref={haloRef} position={[0, 0.04, -0.12]}>
          <ringGeometry args={[0.56, 0.582, 72]} />
          <meshBasicMaterial color="#F4F2FA" transparent opacity={0.78} side={THREE.DoubleSide} />
        </mesh>

        {/* Helmet Shell */}
        <mesh material={suitMat}>
          <sphereGeometry args={[0.32, 32, 32]} />
        </mesh>
        {/* Helmet Side Com-Strap & Metallic Ear Domes (Image 2) */}
        <mesh position={[-0.3, 0.0, -0.02]} rotation={[0, 0, Math.PI / 2]} material={chromeMat}>
          <cylinderGeometry args={[0.085, 0.095, 0.06, 20]} />
        </mesh>
        <mesh position={[0.3, 0.0, -0.02]} rotation={[0, 0, Math.PI / 2]} material={chromeMat}>
          <cylinderGeometry args={[0.085, 0.095, 0.06, 20]} />
        </mesh>
        {/* Ribbed Neck Collar Seal */}
        <mesh position={[0, -0.26, 0]} rotation={[Math.PI / 2, 0, 0]} material={darkTrimMat}>
          <torusGeometry args={[0.24, 0.045, 12, 28]} />
        </mesh>

        {/* Glossy Obsidian Visor */}
        <mesh position={[0, 0.01, 0.11]} material={visorMat}>
          <sphereGeometry args={[0.25, 28, 24]} />
        </mesh>
        {/* Subtle star/moon glints on visor */}
        <mesh position={[-0.08, 0.06, 0.348]}>
          <sphereGeometry args={[0.014, 10, 10]} />
          <meshBasicMaterial color="#FFFFFF" />
        </mesh>
        <mesh position={[0.06, -0.03, 0.345]}>
          <sphereGeometry args={[0.01, 10, 10]} />
          <meshBasicMaterial color="#FF6B9D" />
        </mesh>
      </group>

      {/* Torso + Chest Control Unit + Dials (Image 2) */}
      <mesh position={[0, 0.22, 0]} material={suitMat}>
        <capsuleGeometry args={[0.26, 0.4, 12, 24]} />
      </mesh>
      <mesh position={[0, 0.26, 0.24]} material={suitMat}>
        <boxGeometry args={[0.28, 0.26, 0.1]} />
      </mesh>
      {/* Metallic chest valves */}
      <mesh position={[0.08, 0.18, 0.3]} rotation={[Math.PI / 2, 0, 0]} material={darkTrimMat}>
        <cylinderGeometry args={[0.035, 0.035, 0.04, 16]} />
      </mesh>
      <mesh position={[-0.08, 0.18, 0.3]} rotation={[Math.PI / 2, 0, 0]} material={chromeMat}>
        <cylinderGeometry args={[0.035, 0.035, 0.04, 16]} />
      </mesh>

      {/* PLSS Life-Support Backpack */}
      <mesh position={[0, 0.3, -0.28]} material={suitMat}>
        <boxGeometry args={[0.44, 0.6, 0.24]} />
      </mesh>
      <mesh position={[0, 0.3, -0.41]} material={darkTrimMat}>
        <boxGeometry args={[0.32, 0.42, 0.04]} />
      </mesh>

      {/* Curved Life-Support Hoses */}
      <mesh geometry={leftHoseGeo} material={darkTrimMat} />
      <mesh geometry={rightHoseGeo} material={darkTrimMat} />

      {/* Left Articulated Arm (Shoulder -> Forearm -> Gloved Hand) */}
      <group ref={leftShoulderRef} position={[-0.33, 0.4, 0]}>
        <mesh position={[-0.02, -0.15, 0]} material={suitMat}>
          <capsuleGeometry args={[0.095, 0.22, 10, 16]} />
        </mesh>
        <group ref={leftForearmRef} position={[-0.02, -0.32, 0]}>
          <mesh position={[0, -0.14, 0]} material={suitMat}>
            <capsuleGeometry args={[0.085, 0.2, 10, 16]} />
          </mesh>
          <mesh position={[0, -0.28, 0]} material={darkTrimMat}>
            <sphereGeometry args={[0.082, 14, 14]} />
          </mesh>
        </group>
      </group>

      {/* Right Articulated Arm */}
      <group ref={rightShoulderRef} position={[0.33, 0.4, 0]}>
        <mesh position={[0.02, -0.15, 0]} material={suitMat}>
          <capsuleGeometry args={[0.095, 0.22, 10, 16]} />
        </mesh>
        <group ref={rightForearmRef} position={[0.02, -0.32, 0]}>
          <mesh position={[0, -0.14, 0]} material={suitMat}>
            <capsuleGeometry args={[0.085, 0.2, 10, 16]} />
          </mesh>
          <mesh position={[0, -0.28, 0]} material={darkTrimMat}>
            <sphereGeometry args={[0.082, 14, 14]} />
          </mesh>
        </group>
      </group>

      {/* Cradled Glowing Moon / Time-Orb between cupped hands (Image 1!) */}
      <mesh ref={orbRef} position={[0, 0.18, 0.56]}>
        <sphereGeometry args={[0.155, 24, 24]} />
        <meshStandardMaterial
          map={moonTex}
          emissive="#FFE6A8"
          emissiveIntensity={0.45}
          roughness={0.6}
        />
      </mesh>
      <pointLight position={[0, 0.2, 0.65]} intensity={1.8} distance={2.8} color="#FFE6A8" />

      {/* Left Leg */}
      <group ref={leftLegRef} position={[-0.14, -0.14, 0]}>
        <mesh position={[0, -0.24, 0]} material={suitMat}>
          <capsuleGeometry args={[0.11, 0.36, 10, 16]} />
        </mesh>
        <mesh position={[0, -0.52, 0.05]} material={darkTrimMat}>
          <boxGeometry args={[0.16, 0.13, 0.26]} />
        </mesh>
      </group>

      {/* Right Leg */}
      <group ref={rightLegRef} position={[0.14, -0.14, 0]}>
        <mesh position={[0, -0.24, 0]} material={suitMat}>
          <capsuleGeometry args={[0.11, 0.36, 10, 16]} />
        </mesh>
        <mesh position={[0, -0.52, 0.05]} material={darkTrimMat}>
          <boxGeometry args={[0.16, 0.13, 0.26]} />
        </mesh>
      </group>
    </group>
  );
}
