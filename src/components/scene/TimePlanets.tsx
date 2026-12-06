"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useAnimations, useGLTF } from "@react-three/drei";
import { stage } from "@/lib/stage";

const RING_STREAM_COUNT = 1100;

function seededRand(seedInit: number) {
  let s = seedInit;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeTex(draw: (ctx: CanvasRenderingContext2D, size: number) => void): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function makeMercuryTexture() {
  return makeTex((ctx, size) => {
    ctx.fillStyle = "#8C93A6";
    ctx.fillRect(0, 0, size, size);
    const rand = seededRand(202);
    for (let i = 0; i < 240; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 6 + rand() * 34;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rand() > 0.5 ? "rgba(185,175,155,0.28)" : "rgba(48,58,92,0.34)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 75; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 3 + rand() * 14;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(38,42,56,0.42)";
      ctx.fill();
      ctx.strokeStyle = "rgba(235,238,248,0.4)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  });
}

function makeVenusTexture() {
  return makeTex((ctx, size) => {
    const rand = seededRand(303);
    for (let y = 0; y < size; y++) {
      const ny = y / size;
      const w = 0.5 + 0.5 * Math.sin(ny * 18 + Math.cos(ny * 7));
      const r = Math.round(168 + w * 72);
      const g = Math.round(108 + w * 78);
      const b = Math.round(28 + w * 48);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(0, y, size, 1);
    }
    for (let i = 0; i < 120; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rx = 20 + rand() * 65;
      const ry = 4 + rand() * 14;
      ctx.fillStyle = rand() > 0.5 ? "rgba(255,228,160,0.18)" : "rgba(120,62,12,0.18)";
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function makeEarthTexture() {
  return makeTex((ctx, size) => {
    // Deep cobalt ocean
    ctx.fillStyle = "#124296";
    ctx.fillRect(0, 0, size, size);

    const rand = seededRand(404);
    // Continents (green + desert ochre)
    for (let i = 0; i < 55; i++) {
      const x = rand() * size;
      const y = 45 + rand() * (size - 90);
      const rx = 18 + rand() * 52;
      const ry = 14 + rand() * 38;
      ctx.fillStyle = rand() > 0.35 ? "#3E7A38" : "#B89E62";
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // Polar ice caps
    ctx.fillStyle = "#F4F8FC";
    ctx.fillRect(0, 0, size, 28);
    ctx.fillRect(0, size - 28, size, 28);

    // Swirling white clouds
    for (let i = 0; i < 95; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rx = 22 + rand() * 65;
      const ry = 4 + rand() * 12;
      ctx.fillStyle = "rgba(255,255,255,0.42)";
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function makeMarsTexture() {
  return makeTex((ctx, size) => {
    ctx.fillStyle = "#C44C22";
    ctx.fillRect(0, 0, size, size);
    const rand = seededRand(505);
    for (let i = 0; i < 180; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 8 + rand() * 44;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rand() > 0.48 ? "rgba(105,32,12,0.34)" : "rgba(235,126,68,0.28)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Polar ice cap
    ctx.fillStyle = "rgba(248,244,240,0.85)";
    ctx.fillRect(0, 0, size, 16);
  });
}

function makeJupiterTexture() {
  return makeTex((ctx, size) => {
    const rand = seededRand(606);
    for (let y = 0; y < size; y++) {
      const ny = y / size;
      const b1 = Math.sin(ny * 26);
      const b2 = Math.cos(ny * 62 + 0.8);
      const r = Math.round(188 + b1 * 42 + b2 * 18);
      const g = Math.round(148 + b1 * 48 + b2 * 22);
      const b = Math.round(112 + b1 * 52 + b2 * 24);
      ctx.fillStyle = `rgb(${Math.min(255, r)},${Math.min(255, g)},${Math.min(255, b)})`;
      ctx.fillRect(0, y, size, 1);
    }
    // Great Red Spot
    ctx.fillStyle = "rgba(205, 72, 28, 0.85)";
    ctx.beginPath();
    ctx.ellipse(320, 330, 38, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(245, 225, 195, 0.6)";
    ctx.lineWidth = 3;
    ctx.stroke();

    for (let i = 0; i < 65; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.fillStyle = rand() > 0.5 ? "rgba(255,245,230,0.18)" : "rgba(115,65,35,0.2)";
      ctx.beginPath();
      ctx.ellipse(x, y, 22 + rand() * 55, 3 + rand() * 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function makeSaturnTexture() {
  return makeTex((ctx, size) => {
    for (let y = 0; y < size; y++) {
      const ny = y / size;
      const b = 0.5 + 0.5 * Math.sin(ny * 24);
      const r = Math.round(192 + b * 44);
      const g = Math.round(164 + b * 46);
      const bl = Math.round(115 + b * 42);
      ctx.fillStyle = `rgb(${r},${g},${bl})`;
      ctx.fillRect(0, y, size, 1);
    }
  });
}

function makeIceGiantTexture(isNeptune: boolean) {
  return makeTex((ctx, size) => {
    const rand = seededRand(isNeptune ? 808 : 707);
    for (let y = 0; y < size; y++) {
      const ny = y / size;
      const b = 0.5 + 0.5 * Math.sin(ny * 14);
      if (isNeptune) {
        ctx.fillStyle = `rgb(${Math.round(32 + b * 24)},${Math.round(88 + b * 48)},${Math.round(215 + b * 35)})`;
      } else {
        ctx.fillStyle = `rgb(${Math.round(78 + b * 42)},${Math.round(192 + b * 36)},${Math.round(235 + b * 18)})`;
      }
      ctx.fillRect(0, y, size, 1);
    }
    if (isNeptune) {
      for (let i = 0; i < 25; i++) {
        ctx.fillStyle = "rgba(235,245,255,0.32)";
        ctx.beginPath();
        ctx.ellipse(rand() * size, rand() * size, 24 + rand() * 48, 2 + rand() * 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
}

function makeSaturnRingTexture(icy = false) {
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
    if (icy) {
      ctx.fillStyle = `rgba(145,220,255,${(alpha * 0.65).toFixed(3)})`;
    } else {
      const r = Math.round(210 + 35 * Math.sin(t * 60));
      const g = Math.round(188 + 32 * Math.cos(t * 45));
      const b = Math.round(152 + 28 * Math.sin(t * 80));
      ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
    }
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
  ringStyle: "none" | "uranus" | "saturn";
  tilt: number;
  hasMoon?: boolean;
}

const PLANETS: PlanetDef[] = [
  { name: "Mercury", orbitR: 2.9, size: 0.12, baseAngle: 0.25, speed: 0.42, texIdx: 0, ringStyle: "none", tilt: 0.1 },
  { name: "Venus", orbitR: 3.9, size: 0.17, baseAngle: -0.45, speed: 0.32, texIdx: 1, ringStyle: "none", tilt: 0.15 },
  { name: "Earth", orbitR: 5.0, size: 0.22, baseAngle: 0.55, speed: 0.25, texIdx: 2, ringStyle: "none", tilt: 0.22, hasMoon: true },
  { name: "Mars", orbitR: 6.1, size: 0.15, baseAngle: -0.22, speed: 0.2, texIdx: 3, ringStyle: "none", tilt: 0.18 },
  { name: "Jupiter", orbitR: 8.4, size: 0.68, baseAngle: 0.14, speed: 0.12, texIdx: 4, ringStyle: "none", tilt: 0.14 },
  { name: "Saturn", orbitR: 10.6, size: 0.56, baseAngle: -0.18, speed: 0.085, texIdx: 5, ringStyle: "saturn", tilt: 0.36 },
  { name: "Uranus", orbitR: 12.6, size: 0.36, baseAngle: 0.34, speed: 0.06, texIdx: 6, ringStyle: "uranus", tilt: 0.55 },
  { name: "Neptune", orbitR: 14.4, size: 0.35, baseAngle: -0.32, speed: 0.045, texIdx: 7, ringStyle: "none", tilt: 0.2 },
];

export function TimePlanets() {
  const systemRef = useRef<THREE.Group>(null);
  const sunRef = useRef<THREE.Group>(null);
  const sunAnimRef = useRef<THREE.Group>(null);
  const coronaMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const planetRefs = useRef<Array<THREE.Group | null>>([]);
  const moonRef = useRef<THREE.Mesh>(null);
  const streamRef = useRef<THREE.InstancedMesh>(null);
  const timeAccumRef = useRef(0);
  const dummyRef = useRef(new THREE.Object3D());
  const projVecRef = useRef(new THREE.Vector3());

  const sunGltf = useGLTF("/models/sun.glb");
  const { actions: sunActions } = useAnimations(sunGltf.animations, sunAnimRef);

  const { sunScene, sunScale, sunOffset, sunMaterials } = useMemo(() => {
    const clone = sunGltf.scene.clone(true);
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
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const scale = 3.7 / maxDim;

    return {
      sunScene: clone,
      sunScale: scale,
      sunOffset: new THREE.Vector3(
        -center.x * scale,
        -center.y * scale,
        -center.z * scale
      ),
      sunMaterials: mats,
    };
  }, [sunGltf.scene]);

  useEffect(() => {
    const firstKey = Object.keys(sunActions)[0];
    if (firstKey && sunActions[firstKey]) {
      sunActions[firstKey]?.reset().fadeIn(0.4).play();
    }
    return () => {
      if (firstKey && sunActions[firstKey]) {
        sunActions[firstKey]?.fadeOut(0.3);
      }
    };
  }, [sunActions]);

  const { planetTextures, saturnRingTex, uranusRingTex } = useMemo(() => {
    if (typeof document === "undefined") {
      return { planetTextures: [], saturnRingTex: null, uranusRingTex: null };
    }
    return {
      planetTextures: [
        makeMercuryTexture(),
        makeVenusTexture(),
        makeEarthTexture(),
        makeMarsTexture(),
        makeJupiterTexture(),
        makeSaturnTexture(),
        makeIceGiantTexture(false),
        makeIceGiantTexture(true),
      ],
      saturnRingTex: makeSaturnRingTexture(false),
      uranusRingTex: makeSaturnRingTexture(true),
    };
  }, []);

  useEffect(() => {
    return () => {
      planetTextures.forEach((t) => t.dispose());
      saturnRingTex?.dispose();
      uranusRingTex?.dispose();
      sunMaterials.forEach((m) => m.dispose());
    };
  }, [planetTextures, saturnRingTex, uranusRingTex, sunMaterials]);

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

    const leftX = isPhone ? -2.1 : -4.6;
    const holeX = isPhone ? 0.35 : 1.15;
    const targetX = THREE.MathUtils.lerp(leftX, holeX, stage.sunCollapse);
    const targetY = isPhone ? 1.15 : 0.0;

    sys.position.set(
      targetX + stage.pointer.x * 0.16,
      targetY + stage.pointer.y * 0.12,
      -1.8
    );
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
    sunMaterials.forEach((m) => {
      m.opacity = sunLife;
    });
    if (coronaMatRef.current) coronaMatRef.current.opacity = 0.34 * sunLife;
    if (lightRef.current) lightRef.current.intensity = 135 * sunLife;

    const pull = stage.sunCollapse * 0.24;
    PLANETS.forEach((def, idx) => {
      const pGrp = planetRefs.current[idx];
      if (!pGrp) return;
      const ang = def.baseAngle + t * def.speed + p * 0.35;
      const r = def.orbitR * (1 - pull);
      pGrp.position.set(Math.cos(ang) * r, Math.sin(ang) * r * 0.82, 0);
      pGrp.rotation.y = t * 0.32 + idx;
      const pScale = Math.max(0.01, 1 - stage.hole * 0.55);
      pGrp.scale.setScalar(pScale);
    });

    if (moonRef.current) {
      moonRef.current.position.set(Math.cos(t * 1.4) * 0.42, Math.sin(t * 1.4) * 0.32, 0.1);
    }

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
      {/* Warm realistic solar pointLight */}
      <pointLight ref={lightRef} position={[0, 0, 1.5]} intensity={135} distance={38} decay={1.2} color="#FFF4DC" />
      <ambientLight intensity={0.16} color="#4A5478" />

      {/* Real 3D Sun GLB on the LEFT */}
      <group ref={sunRef} position={[0, 0, 0]}>
        <group ref={sunAnimRef}>
          <primitive
            object={sunScene}
            scale={sunScale}
            position={[sunOffset.x, sunOffset.y, sunOffset.z]}
          />
        </group>
      </group>
      <mesh position={[0, 0, -0.1]}>
        <ringGeometry args={[1.82, 2.75, 64]} />
        <meshBasicMaterial
          ref={coronaMatRef}
          color="#FF962E"
          transparent
          opacity={0.34}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Sweeping ring lane */}
      <mesh scale={[1, 0.82, 1]}>
        <ringGeometry args={[6.4, 7.8, 128]} />
        <meshBasicMaterial
          map={saturnRingTex}
          transparent
          opacity={0.38}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* 8 Realistic Planets */}
      {PLANETS.map((def, idx) => (
        <group key={def.name}>
          <mesh scale={[1, 0.82, 1]}>
            <ringGeometry args={[def.orbitR - 0.012, def.orbitR + 0.012, 128]} />
            <meshBasicMaterial
              color="#7882A8"
              transparent
              opacity={0.22}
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
                bumpScale={0.02}
                roughness={0.78}
                metalness={0.04}
              />
            </mesh>

            {def.hasMoon && (
              <mesh ref={moonRef} position={[0.42, 0, 0.1]}>
                <sphereGeometry args={[0.055, 16, 16]} />
                <meshStandardMaterial color="#D0D2D6" roughness={0.85} />
              </mesh>
            )}

            {def.ringStyle === "saturn" && (
              <mesh rotation={[Math.PI / 2.35, def.tilt, 0]}>
                <ringGeometry args={[def.size * 1.38, def.size * 2.55, 64]} />
                <meshStandardMaterial
                  map={saturnRingTex}
                  transparent
                  opacity={0.92}
                  roughness={0.6}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
            )}

            {def.ringStyle === "uranus" && (
              <mesh rotation={[Math.PI / 2.1, def.tilt, 0]}>
                <ringGeometry args={[def.size * 1.38, def.size * 1.95, 64]} />
                <meshBasicMaterial
                  map={uranusRingTex}
                  transparent
                  opacity={0.75}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
            )}
          </group>
        </group>
      ))}

      {/* Tumbling rocky asteroid belt */}
      <instancedMesh
        ref={streamRef}
        args={[undefined, undefined, RING_STREAM_COUNT]}
        frustumCulled={false}
      >
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#B8A99A" roughness={0.85} metalness={0.1} />
      </instancedMesh>
    </group>
  );
}

useGLTF.preload("/models/sun.glb");
