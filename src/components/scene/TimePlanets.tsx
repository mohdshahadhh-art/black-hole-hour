"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { stage } from "@/lib/stage";

const RING_STREAM_COUNT = 1100;

function seededRand(seedInit: number) {
  let s = seedInit;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeSolarTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
  grad.addColorStop(0, "#FFF2F8");
  grad.addColorStop(0.6, "#FF7AB0");
  grad.addColorStop(1, "#5E4BFF");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const rand = seededRand(101);
  for (let i = 0; i < 480; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 6 + rand() * 28;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const bright = rand() > 0.4;
    g.addColorStop(0, bright ? "rgba(255,242,248,0.28)" : "rgba(79,70,255,0.25)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeGasGiantTexture(seed: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const rand = seededRand(seed);

  // Electric Indigo + Coral-Pink + Warm Cream bands (like Image 1)
  for (let y = 0; y < size; y++) {
    const ny = y / size;
    const w1 = 0.5 + 0.5 * Math.sin(ny * 22);
    const w2 = 0.5 + 0.5 * Math.cos(ny * 54 + 1.1);
    const r = Math.round(70 + w1 * 175 + w2 * 10);
    const g = Math.round(55 + w2 * 95 + w1 * 45);
    const b = Math.round(165 + (1 - w1) * 90);
    ctx.fillStyle = `rgb(${Math.min(255, r)},${Math.min(255, g)},${Math.min(255, b)})`;
    ctx.fillRect(0, y, size, 1);
  }

  // Great storm spot & eddies
  ctx.fillStyle = "rgba(255, 77, 141, 0.45)";
  ctx.beginPath();
  ctx.ellipse(300, 320, 42, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 75; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 18 + rand() * 52;
    const ry = 3 + rand() * 9;
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,242,248,0.16)" : "rgba(94,75,255,0.22)";
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeRockyTexture(seed: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const rand = seededRand(seed);

  ctx.fillStyle = "#564CE8";
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 8 + rand() * 36;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rand() > 0.5 ? "rgba(255,94,153,0.28)" : "rgba(18,16,36,0.34)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  for (let i = 0; i < 55; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 3 + rand() * 14;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(12,10,28,0.45)";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(244,242,250,0.38)";
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeStreakedRingTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = 32;
  const ctx = canvas.getContext("2d")!;

  for (let x = 0; x < size; x++) {
    const t = x / size;
    const cassini = t > 0.58 && t < 0.65 ? 0.1 : 1.0;
    const streak = 0.5 + 0.32 * Math.sin(t * 140) + 0.18 * Math.cos(t * 290);
    const alpha = Math.max(0, Math.min(1, streak * cassini * Math.sin(t * Math.PI)));
    // Warm coral-gold to electric violet ring lanes (like Image 1 & 2)
    const r = Math.round(180 + 75 * Math.sin(t * 60));
    const g = Math.round(110 + 95 * Math.cos(t * 45));
    const b = Math.round(215 + 40 * Math.sin(t * 80));
    ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
    ctx.fillRect(x, 0, 1, 32);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface PlanetDef {
  name: string;
  orbitR: number;
  size: number;
  baseAngle: number;
  speed: number;
  texIdx: number;
  ringStyle: "none" | "thin" | "saturn";
  tilt: number;
}

// Generous spacing between planets, all orbiting 360 deg around the Sun on the left
const PLANETS: PlanetDef[] = [
  { name: "Mercury", orbitR: 2.9, size: 0.12, baseAngle: 0.25, speed: 0.42, texIdx: 2, ringStyle: "none", tilt: 0.1 },
  { name: "Venus", orbitR: 3.9, size: 0.17, baseAngle: -0.45, speed: 0.32, texIdx: 1, ringStyle: "none", tilt: 0.15 },
  { name: "Earth", orbitR: 5.0, size: 0.21, baseAngle: 0.55, speed: 0.25, texIdx: 2, ringStyle: "none", tilt: 0.22 },
  { name: "Mars", orbitR: 6.1, size: 0.15, baseAngle: -0.22, speed: 0.2, texIdx: 2, ringStyle: "none", tilt: 0.18 },
  { name: "Jupiter", orbitR: 8.4, size: 0.66, baseAngle: 0.14, speed: 0.12, texIdx: 0, ringStyle: "thin", tilt: 0.24 },
  { name: "Saturn", orbitR: 10.6, size: 0.56, baseAngle: -0.18, speed: 0.085, texIdx: 1, ringStyle: "saturn", tilt: 0.36 },
  { name: "Neptune", orbitR: 12.8, size: 0.38, baseAngle: 0.38, speed: 0.06, texIdx: 0, ringStyle: "thin", tilt: -0.2 },
];

export function TimePlanets() {
  const systemRef = useRef<THREE.Group>(null);
  const sunRef = useRef<THREE.Mesh>(null);
  const sunMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const coronaMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const planetRefs = useRef<Array<THREE.Group | null>>([]);
  const streamRef = useRef<THREE.InstancedMesh>(null);
  const timeAccumRef = useRef(0);
  const dummyRef = useRef(new THREE.Object3D());
  const projVecRef = useRef(new THREE.Vector3());

  const { solarTex, planetTextures, ringTex } = useMemo(() => {
    if (typeof document === "undefined") {
      return { solarTex: null, planetTextures: [], ringTex: null };
    }
    return {
      solarTex: makeSolarTexture(),
      planetTextures: [
        makeGasGiantTexture(303),
        makeGasGiantTexture(707),
        makeRockyTexture(909),
      ],
      ringTex: makeStreakedRingTexture(),
    };
  }, []);

  useEffect(() => {
    return () => {
      solarTex?.dispose();
      planetTextures.forEach((t) => t.dispose());
      ringTex?.dispose();
    };
  }, [solarTex, planetTextures, ringTex]);

  // Sweeping high-speed ring boulders / debris stream (like Image 2)
  const streamSeeds = useMemo(() => {
    const rand = seededRand(2026);
    return Array.from({ length: RING_STREAM_COUNT }, () => ({
      radius: 7.0 + (rand() - 0.5) * 1.4,
      angle: rand() * Math.PI * 2,
      yJitter: (rand() - 0.5) * 0.22,
      scale: 0.014 + rand() * 0.048,
      speed: 0.24 + rand() * 0.32,
      rotSpeed: (rand() - 0.5) * 2.5,
    }));
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const p = stage.p;
    const sys = systemRef.current;
    if (!sys) return;

    const sysOpacity = Math.max(0, 1 - stage.clockVisible * 1.3);
    sys.visible = sysOpacity > 0.01;
    if (!sys.visible) return;

    timeAccumRef.current += dt * stage.time;
    const t = timeAccumRef.current;

    const isPhone = stage.isPhone;
    const baseScale = isPhone ? 0.48 : 0.78;

    // Sun sits on the LEFT side, glides smoothly toward center as it becomes the Black Hole
    const leftX = isPhone ? -2.1 : -4.6;
    const holeX = isPhone ? 0 : -0.6;
    const targetX = THREE.MathUtils.lerp(leftX, holeX, stage.sunCollapse);
    const targetY = isPhone ? 1.15 : 0.0;

    sys.position.set(
      targetX + stage.pointer.x * 0.16,
      targetY + stage.pointer.y * 0.12,
      -1.8
    );
    // Perspective tilt reminiscent of Image 2's sweeping ring plane
    sys.rotation.set(0.58 + p * 0.16, 0.12, -0.06);
    sys.scale.setScalar(baseScale);

    if (stage.clockVisible < 0.5 && sunRef.current) {
      sunRef.current.getWorldPosition(projVecRef.current);
      projVecRef.current.project(state.camera);
      stage.clockCenterNDC.x = projVecRef.current.x;
      stage.clockCenterNDC.y = projVecRef.current.y;
    }

    const sunLife = Math.max(0, 1 - stage.sunCollapse);
    if (sunRef.current) {
      sunRef.current.rotation.y = t * 0.06;
      sunRef.current.scale.setScalar(Math.max(0.01, 0.15 + sunLife * 0.85));
      sunRef.current.visible = sunLife > 0.02;
    }
    if (sunMatRef.current) {
      sunMatRef.current.opacity = sunLife;
    }
    if (coronaMatRef.current) {
      coronaMatRef.current.opacity = 0.28 * sunLife;
    }
    if (lightRef.current) {
      lightRef.current.intensity = 110 * sunLife;
    }

    // All planets genuinely rotate (orbit 360 deg) around the Sun!
    const pull = stage.sunCollapse * 0.24;
    PLANETS.forEach((def, idx) => {
      const pGrp = planetRefs.current[idx];
      if (!pGrp) return;
      const ang = def.baseAngle + t * def.speed + p * 0.35;
      const r = def.orbitR * (1 - pull);
      pGrp.position.set(Math.cos(ang) * r, Math.sin(ang) * r * 0.82, 0);
      pGrp.rotation.y = t * 0.28 + idx;
      const pScale = Math.max(0.01, 1 - stage.hole * 0.55);
      pGrp.scale.setScalar(pScale);
    });

    // High-speed sweeping ring stream boulders (Image 2 motion)
    const streamMesh = streamRef.current;
    if (streamMesh) {
      const dummy = dummyRef.current;
      const diff = stage.diffuse;
      for (let i = 0; i < RING_STREAM_COUNT; i++) {
        const a = streamSeeds[i];
        const ang = a.angle + t * a.speed + p * 0.55;
        const r = a.radius * (1 - pull) + diff * 0.55 * Math.sin(i);
        dummy.position.set(
          Math.cos(ang) * r,
          Math.sin(ang) * r * 0.82 + a.yJitter,
          a.yJitter * 0.6
        );
        dummy.rotation.set(t * a.rotSpeed, t * a.rotSpeed * 0.7, ang);
        // Stretch boulders slightly along orbital tangent for Image 2 speed-streak feel
        const streak = 1 + stage.time * 1.4 + diff * 1.8;
        dummy.scale.set(a.scale * streak, a.scale, a.scale);
        dummy.updateMatrix();
        streamMesh.setMatrixAt(i, dummy.matrix);
      }
      streamMesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group ref={systemRef}>
      <pointLight ref={lightRef} position={[0, 0, 1.5]} intensity={110} distance={34} decay={1.25} color="#FFF2F8" />
      <ambientLight intensity={0.18} color="#5E4BFF" />

      {/* Sun on the LEFT */}
      <mesh ref={sunRef} position={[0, 0, 0]}>
        <sphereGeometry args={[1.85, 48, 48]} />
        <meshBasicMaterial ref={sunMatRef} map={solarTex} color="#FFF2F8" transparent opacity={1} />
      </mesh>
      <mesh position={[0, 0, -0.1]}>
        <ringGeometry args={[1.82, 2.65, 64]} />
        <meshBasicMaterial
          ref={coronaMatRef}
          color="#FF4D8D"
          transparent
          opacity={0.28}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Sweeping streaked ring lane (like Image 2) */}
      <mesh scale={[1, 0.82, 1]}>
        <ringGeometry args={[6.4, 7.8, 128]} />
        <meshBasicMaterial
          map={ringTex}
          transparent
          opacity={0.45}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Spaced-out planets rotating around the Sun */}
      {PLANETS.map((def, idx) => (
        <group key={def.name}>
          <mesh scale={[1, 0.82, 1]}>
            <ringGeometry args={[def.orbitR - 0.012, def.orbitR + 0.012, 128]} />
            <meshBasicMaterial
              color="#5E4BFF"
              transparent
              opacity={0.28}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>

          <group
            ref={(el) => {
              planetRefs.current[idx] = el;
            }}
          >
            <mesh>
              <sphereGeometry args={[def.size, 36, 36]} />
              <meshStandardMaterial
                map={planetTextures[def.texIdx] ?? null}
                bumpMap={planetTextures[def.texIdx] ?? null}
                bumpScale={0.025}
                roughness={0.72}
                metalness={0.08}
              />
            </mesh>

            {def.ringStyle === "saturn" && (
              <mesh rotation={[Math.PI / 2.35, def.tilt, 0]}>
                <ringGeometry args={[def.size * 1.38, def.size * 2.55, 64]} />
                <meshStandardMaterial
                  map={ringTex}
                  transparent
                  opacity={0.9}
                  roughness={0.55}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
            )}

            {def.ringStyle === "thin" && (
              <mesh rotation={[Math.PI / 2.2, def.tilt, 0]}>
                <ringGeometry args={[def.size * 1.35, def.size * 1.44, 64]} />
                <meshBasicMaterial
                  color="#FF6B9D"
                  transparent
                  opacity={0.48}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
            )}
          </group>
        </group>
      ))}

      {/* Tumbling ring-stream boulders */}
      <instancedMesh
        ref={streamRef}
        args={[undefined, undefined, RING_STREAM_COUNT]}
        frustumCulled={false}
      >
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#D4B8D8" roughness={0.82} metalness={0.15} />
      </instancedMesh>
    </group>
  );
}
