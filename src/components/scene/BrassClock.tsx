"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { stage, COLORS, HOUR_NAMES, easeBackOut, easeOut } from "@/lib/stage";

const MARK_COUNT = 24;

const DIAL_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DIAL_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;

  uniform sampler2D uMap;
  uniform float uMorph;
  uniform float uOpacity;
  uniform float uTime;

  void main() {
    vec2 d = vUv - 0.5;
    float r = length(d);
    if (r > 0.5) discard;

    float a = atan(d.y, d.x);

    // Logarithmic Droste spiral warp (Reference Image 4)
    float spiral = uMorph * 5.4;
    float warpedA = a + spiral * log(max(r, 0.02)) - uMorph * uTime * 0.35;
    float logR = fract(log(max(r, 0.015)) * 1.25 - uMorph * 0.9) * 0.46 + 0.03;
    float warpedR = mix(r, logR, smoothstep(0.12, 0.92, uMorph));

    vec2 sampleUv = clamp(vec2(0.5) + vec2(cos(warpedA), sin(warpedA)) * warpedR, 0.01, 0.99);
    vec4 tex = texture2D(uMap, sampleUv);

    // Singularity darkening at center + subtle acid-lime rim glow during warp
    float holeCore = 1.0 - smoothstep(0.02, 0.22 * uMorph + 0.01, r);
    vec3 voidCol = vec3(0.0235, 0.0275, 0.0196);
    vec3 limeCol = vec3(0.7216, 0.9490, 0.0);

    vec3 col = mix(tex.rgb, voidCol, holeCore * uMorph);
    float rim = exp(-pow((r - 0.22 * uMorph) / 0.04, 2.0)) * uMorph;
    col += limeCol * rim * 0.45;

    gl_FragColor = vec4(col, uOpacity);
  }
`;

function buildDialTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.48;

  // Crisp bone/parchment radial gradient
  const grad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
  grad.addColorStop(0, "#F5F7EF");
  grad.addColorStop(0.78, "#EFF2E8");
  grad.addColorStop(1, "#DCE3CE");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Concentric hairline rings
  ctx.strokeStyle = "rgba(11, 13, 9, 0.28)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(11, 13, 9, 0.14)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
  ctx.stroke();

  const numerals = [
    "XXIV", "II", "IV", "VI", "VIII", "X",
    "XII", "XIV", "XVI", "XVIII", "XX", "XXII",
  ];
  ctx.fillStyle = "#0B0D09";
  ctx.font = '500 38px "Bodoni Moda", Georgia, serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const nr = r * 0.74;
    const x = cx + Math.cos(angle) * nr;
    const y = cy + Math.sin(angle) * nr;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.PI / 2);
    ctx.fillText(numerals[i], 0, 0);
    ctx.restore();
  }

  ctx.fillStyle = "rgba(11, 13, 9, 0.52)";
  ctx.font = '500 16px "IBM Plex Mono", monospace';
  ctx.fillText("XXV · CHRONO", cx, cy + r * 0.34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createProceduralEnv(gl: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(gl);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color("#141810");

  const panelGeo = new THREE.PlaneGeometry(10, 10);
  const panels: Array<{ pos: [number, number, number]; rot: [number, number, number]; col: string }> = [
    { pos: [0, 6, 0], rot: [Math.PI / 2, 0, 0], col: "#EFF2E8" },
    { pos: [0, -6, 0], rot: [-Math.PI / 2, 0, 0], col: "#1F2618" },
    { pos: [6, 0, 0], rot: [0, -Math.PI / 2, 0], col: "#B8F200" },
    { pos: [-6, 0, 0], rot: [0, Math.PI / 2, 0], col: "#6B7F46" },
    { pos: [0, 0, 6], rot: [0, Math.PI, 0], col: "#DCE3CE" },
    { pos: [0, 0, -6], rot: [0, 0, 0], col: "#2A3320" },
  ];

  panels.forEach((p) => {
    const mat = new THREE.MeshBasicMaterial({ color: p.col, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(panelGeo, mat);
    mesh.position.set(...p.pos);
    mesh.rotation.set(...p.rot);
    envScene.add(mesh);
  });

  const rt = pmrem.fromScene(envScene, 0.04);
  panelGeo.dispose();
  pmrem.dispose();
  return rt.texture;
}

export function BrassClock({ fontsReady }: { fontsReady: boolean }) {
  const { gl, size } = useThree();
  const rootRef = useRef<THREE.Group>(null);
  const watchRef = useRef<THREE.Group>(null);
  const hourHandRef = useRef<THREE.Mesh>(null);
  const minHandRef = useRef<THREE.Mesh>(null);
  const marksRef = useRef<THREE.InstancedMesh>(null);
  const mark25Ref = useRef<THREE.Mesh>(null);
  const pivotDotRef = useRef<THREE.Mesh>(null);

  const clockSecondsRef = useRef(0);
  const dummyRef = useRef(new THREE.Object3D());
  const projVecRef = useRef(new THREE.Vector3());
  const targetPosRef = useRef(new THREE.Vector3(2.2, 0, 0));
  const currentPosRef = useRef(new THREE.Vector3(2.2, 4.5, 0));
  const envTexRef = useRef<THREE.Texture | null>(null);

  useEffect(() => {
    const envTex = createProceduralEnv(gl);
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

  const caseGeometry = useMemo(() => {
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.0, -0.22),
      new THREE.Vector2(1.45, -0.22),
      new THREE.Vector2(1.78, -0.14),
      new THREE.Vector2(1.88, 0.0),
      new THREE.Vector2(1.86, 0.14),
      new THREE.Vector2(1.72, 0.24),
      new THREE.Vector2(1.58, 0.24),
      new THREE.Vector2(1.56, 0.08),
      new THREE.Vector2(0.0, 0.08),
    ];
    const geom = new THREE.LatheGeometry(pts, 56);
    geom.rotateX(Math.PI / 2);
    return geom;
  }, []);

  const { hourHandGeo, minHandGeo } = useMemo(() => {
    const makeHand = (len: number, width: number) => {
      const shape = new THREE.Shape();
      shape.moveTo(-width, -0.12);
      shape.lineTo(width, -0.12);
      shape.lineTo(width * 0.42, len * 0.85);
      shape.lineTo(0, len);
      shape.lineTo(-width * 0.42, len * 0.85);
      shape.closePath();

      return new THREE.ExtrudeGeometry(shape, {
        depth: 0.028,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 2,
      });
    };

    const baseLen = 0.78;
    return {
      hourHandGeo: makeHand(baseLen, 0.052),
      minHandGeo: makeHand(baseLen * 1.618, 0.036),
    };
  }, []);

  const brassMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const dialShaderRef = useRef<THREE.ShaderMaterial>(null);
  const glassMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const dialUniforms = useMemo(
    () => ({
      uMap: { value: null as THREE.Texture | null },
      uMorph: { value: 0 },
      uOpacity: { value: 1 },
      uTime: { value: 0 },
    }),
    []
  );

  const brassMat = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: COLORS.brass,
      metalness: 0.92,
      roughness: 0.28,
      transparent: true,
      opacity: 1,
    });
  }, []);

  const aurumMat = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: COLORS.aurum,
      emissive: COLORS.aurum,
      emissiveIntensity: 0.55,
      metalness: 0.85,
      roughness: 0.2,
    });
  }, []);

  useEffect(() => {
    brassMatRef.current = brassMat;
  }, [brassMat]);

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
      const fallbackX = isPhone ? 0 : p < 0.146 ? 2.1 : p < 0.382 ? 0.5 : p < 0.7 ? 0 : p < 0.93 ? -1.8 : 0;
      const fallbackY = isPhone ? 1.2 : 0;
      targetPos.set(fallbackX, fallbackY, 0);
    }

    // Intro drop offset (1.0s out easing)
    const introDropY = (1 - easeOut(stage.introProgress)) * 4.5;
    targetPos.y += introDropY;

    const lerpRate = 1 - Math.pow(0.001, dt);
    currentPos.lerp(targetPos, lerpRate);

    // Camera slow dolly + cursor parallax
    const targetCamX = stage.pointer.x * 0.25;
    const targetCamY = stage.pointer.y * 0.15;
    cam.position.x += (targetCamX - cam.position.x) * 0.08;
    cam.position.y += (targetCamY - cam.position.y) * 0.08;
    cam.position.z = camZ;
    cam.lookAt(0, 0, 0);

    // Damped spring rotation around watch center (no chain)
    if (!stage.isDraggingClock) {
      const idleDrive = Math.sin(t * 1.1) * 0.014;
      const acc = -9 * stage.clockAngle - 0.9 * stage.clockVel + idleDrive;
      stage.clockVel += acc * dt;
      stage.clockAngle += stage.clockVel * dt;
    }

    // Smooth transformation from watch -> tilted black hole
    const morph = stage.watchMorph;
    const watchOpacity = Math.max(0, 1 - morph * 1.15);
    if (brassMatRef.current) brassMatRef.current.opacity = watchOpacity;
    if (dialShaderRef.current) {
      dialShaderRef.current.uniforms.uMap.value = dialTexture;
      dialShaderRef.current.uniforms.uMorph.value = morph;
      dialShaderRef.current.uniforms.uOpacity.value = watchOpacity;
      dialShaderRef.current.uniforms.uTime.value = t;
    }
    if (glassMatRef.current) glassMatRef.current.opacity = 0.14 * watchOpacity;

    if (rootRef.current) {
      rootRef.current.position.set(currentPos.x, currentPos.y, currentPos.z);

      let rotY = 0;
      if (p >= 0.48 && p <= 0.72) {
        const orbitT = Math.sin(((p - 0.48) / 0.24) * Math.PI);
        rotY = orbitT * ((25 * Math.PI) / 180);
      }
      rootRef.current.rotation.y = rotY;

      const baseScale = isPhone ? 0.72 : 1.0;
      const morphScale = 1 - morph * 0.62;
      const velSmear = Math.min(0.12, Math.abs(stage.vel) * 0.8);
      rootRef.current.scale.set(
        baseScale * morphScale * (1 - velSmear * 0.3),
        baseScale * morphScale * (1 + velSmear),
        baseScale * morphScale
      );
    }

    if (watchRef.current) {
      // Smoothly tilt toward black hole's -0.32 rad tilt as it transforms
      watchRef.current.rotation.z = stage.clockAngle - morph * 0.32;
      watchRef.current.rotation.x = morph * 0.45;
      watchRef.current.visible = watchOpacity > 0.01;
    }

    // Project watch/hole center to NDC for BlackHolePass
    if (rootRef.current) {
      rootRef.current.getWorldPosition(projVec);
      projVec.project(cam);
      stage.clockCenterNDC.x = projVec.x;
      stage.clockCenterNDC.y = projVec.y;
    }

    // Clock hands tick multiplied by stage.time (time dilation)
    clockSecondsRef.current += dt * stage.time;
    const sec = clockSecondsRef.current;
    if (minHandRef.current) {
      minHandRef.current.rotation.z = -(sec * 0.22);
    }
    if (hourHandRef.current) {
      hourHandRef.current.rotation.z = -(sec * 0.22) / 12 - 0.8;
    }

    // 24 dial marks: spiral inward during squeeze, recompute to 25 slots when born
    const totalSlots = 24 + stage.born;
    if (marksRef.current) {
      const squeezeT = p < 0.12 ? 0 : p < 0.382 ? (p - 0.12) / (0.382 - 0.12) : p < 0.618 ? 1 : 0;

      for (let i = 0; i < MARK_COUNT; i++) {
        const baseAngle = -(i / totalSlots) * Math.PI * 2 + Math.PI / 2;
        const markDelay = (i / MARK_COUNT) * 0.65;
        const localSqueeze = Math.max(0, Math.min(1, (squeezeT - markDelay) / 0.35));

        const spiralAngle = baseAngle - localSqueeze * Math.PI * 1.4;
        const radius = 1.42 * (1 - localSqueeze * 0.94);
        const liftZ = 0.12 + Math.sin(localSqueeze * Math.PI) * 0.45;

        const mx = Math.cos(spiralAngle) * radius;
        const my = Math.sin(spiralAngle) * radius;

        dummy.position.set(mx, my, liftZ);
        dummy.rotation.set(0, 0, spiralAngle - Math.PI / 2);

        const stretchY = 1 + localSqueeze * 3.8;
        const shrinkX = Math.max(0.15, 1 - localSqueeze * 0.7);
        const fadeScale = p >= 0.382 && p < 0.618 ? 0.001 : 1;

        dummy.scale.set(shrinkX * fadeScale, stretchY * fadeScale, fadeScale);
        dummy.updateMatrix();
        marksRef.current.setMatrixAt(i, dummy.matrix);
      }
      marksRef.current.instanceMatrix.needsUpdate = true;
    }

    // 25th Acid-Lime mark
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

    // Central pivot dot
    if (pivotDotRef.current) {
      const mat = pivotDotRef.current.material as THREE.MeshStandardMaterial;
      if (p < 0.56 || p >= 0.92) {
        mat.color.set(COLORS.void);
        mat.emissive.set(COLORS.void);
        mat.emissiveIntensity = 0;
        pivotDotRef.current.scale.setScalar(1);
      } else {
        mat.color.set(stage.sunTint);
        mat.emissive.set(stage.sunTint);
        mat.emissiveIntensity = 0.85 * stage.born;
        pivotDotRef.current.scale.setScalar(1 + stage.born * 1.4);
      }
    }

    // Pointer hover detection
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
        } else if (stage.hole > 0.25) {
          stage.hoverLabel = "Drag vortex";
          stage.hoverKind = "clock";
        } else if (p < 0.15 || p > 0.9) {
          stage.hoverLabel = "Drag me";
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
      <directionalLight position={[4, 6, 5]} intensity={1.9} color="#F4FFD6" />
      <directionalLight position={[-5, -2, -3]} intensity={0.95} color="#B8F200" />

      <group ref={rootRef}>
        <group ref={watchRef}>
          {/* Lathe case */}
          <mesh geometry={caseGeometry} material={brassMat} />

          {/* Crown and bow ring (no chain) */}
          <mesh position={[0, 1.94, 0]} material={brassMat}>
            <cylinderGeometry args={[0.14, 0.16, 0.22, 24]} />
          </mesh>
          <mesh position={[0, 2.1, 0]} material={brassMat}>
            <torusGeometry args={[0.2, 0.036, 12, 28]} />
          </mesh>

          {/* Dial disc with Droste spiral warp shader */}
          <mesh position={[0, 0, 0.09]}>
            <circleGeometry args={[1.56, 64]} />
            <shaderMaterial
              ref={dialShaderRef}
              vertexShader={DIAL_VERT}
              fragmentShader={DIAL_FRAG}
              uniforms={dialUniforms}
              transparent
            />
          </mesh>

          {/* 24 instanced hour marks */}
          <instancedMesh
            ref={marksRef}
            args={[undefined, brassMat, MARK_COUNT]}
            frustumCulled={false}
          >
            <boxGeometry args={[0.036, 0.14, 0.024]} />
          </instancedMesh>

          {/* 25th Acid-Lime mark */}
          <mesh ref={mark25Ref} material={aurumMat} visible={false}>
            <boxGeometry args={[0.048, 0.18, 0.034]} />
          </mesh>

          {/* Extruded hands (1 : 1.618) */}
          <mesh
            ref={hourHandRef}
            geometry={hourHandGeo}
            material={brassMat}
            position={[0, 0, 0.13]}
          />
          <mesh
            ref={minHandRef}
            geometry={minHandGeo}
            material={brassMat}
            position={[0, 0, 0.165]}
          />

          {/* Central pivot dot */}
          <mesh ref={pivotDotRef} position={[0, 0, 0.2]}>
            <sphereGeometry args={[0.065, 20, 20]} />
            <meshStandardMaterial color={COLORS.void} roughness={0.3} metalness={0.4} />
          </mesh>

          {/* Glass crystal disc */}
          <mesh position={[0, 0, 0.23]}>
            <circleGeometry args={[1.57, 48]} />
            <meshStandardMaterial
              ref={glassMatRef}
              color="#FFFFFF"
              transparent
              opacity={0.14}
              roughness={0.08}
              metalness={0.1}
              depthWrite={false}
            />
          </mesh>
        </group>
      </group>
    </>
  );
}
