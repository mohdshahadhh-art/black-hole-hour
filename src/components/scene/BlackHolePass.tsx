"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { stage, COLORS, getBackgroundAtProgress } from "@/lib/stage";

const PARTICLE_COUNT = 10000;

const BLACK_HOLE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.9999, 1.0);
  }
`;

const BLACK_HOLE_FRAG = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform vec2 uRes;
  uniform vec2 uC;        // hole center in aspect-corrected coords
  uniform float uHole;    // 0..1
  uniform float uBorn;    // 0..1
  uniform float uJet;     // 0..1
  uniform float uHover;   // 0..1 metallic fluid hover state
  uniform float uTime;
  uniform float uProgress;
  uniform vec3 uBgColor;
  uniform vec2 uPtr;      // pointer in aspect-corrected coords
  uniform float uPtrStrength;
  uniform vec2 uKickPos;
  uniform float uKickTime;
  uniform float uKickActive;

  const float PI = 3.14159265359;
  const float TILT = -0.46;

  vec2 lensUV(vec2 p, vec2 c, float te, float mass) {
    vec2 d = p - c;
    float r2 = dot(d, d) + 1e-5;
    return c + d * (1.0 - te * te * mass / r2);
  }

  vec2 rotate2D(vec2 v, float a) {
    float c = cos(a);
    float s = sin(a);
    return vec2(v.x * c - v.y * s, v.x * s + v.y * c);
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float plasmaStream(float r, float angle, float rs, float time) {
    float logR = log(max(r / max(rs, 0.001), 0.1));
    float spiral = angle + logR * 2.4 - time * 0.35;
    float n1 = noise(vec2(logR * 7.5, spiral * 3.0));
    float n2 = noise(vec2(logR * 16.0 - time * 0.4, spiral * 6.0));
    float rings = 0.55 + 0.45 * sin(logR * 22.0 - time * 0.6 + n1 * 2.2);
    return clamp(rings * (0.55 + 0.45 * n1) * (0.7 + 0.3 * n2), 0.0, 1.0);
  }

  void main() {
    float aspect = uRes.x / max(uRes.y, 1.0);
    vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);

    float te = 0.22 * uHole;
    float rs = 0.115 * uHole;
    float px = 1.5 / max(uRes.y, 1.0);

    vec2 src = lensUV(p, uC, te, 1.0);

    if (uPtrStrength > 0.001) {
      src = lensUV(src, uPtr, 0.03 * uPtrStrength, 1.0);
    }

    if (uKickActive > 0.5) {
      vec2 kd = src - uKickPos;
      float kr = length(kd);
      float waveRadius = uKickTime * 0.85;
      float ring = exp(-pow((kr - waveRadius) / 0.035, 2.0));
      float decay = max(0.0, 1.0 - uKickTime * 0.7);
      src += normalize(kd + 1e-5) * sin((kr - waveRadius) * 45.0) * 0.008 * ring * decay;
    }

    vec3 voidCol  = vec3(0.015, 0.015, 0.025);
    vec3 violet   = vec3(0.369, 0.294, 1.0);
    vec3 coral    = vec3(1.0, 0.35, 0.58);
    vec3 goldWarm = vec3(1.0, 0.82, 0.55);
    vec3 cyanEdge = vec3(0.48, 0.85, 1.0);
    vec3 whiteHot = vec3(1.0, 0.96, 0.98);
    vec3 chromeHi = vec3(0.92, 0.95, 1.0);

    float radial = length(src - uC);
    vec3 col = uBgColor * (1.0 - 0.08 * smoothstep(0.0, 0.85, radial));

    // Soft realistic golden solar corona glow on the LEFT side (fades as Sun becomes Black Hole)
    vec2 sunLeft = vec2(-aspect * 0.34, 0.0);
    float sunDist = length(src - sunLeft);
    float sunCorona = exp(-sunDist * 3.0) * 0.30 * (1.0 - uHole);
    col += mix(vec3(1.0, 0.56, 0.14), vec3(1.0, 0.94, 0.78), 0.45) * sunCorona;

    if (uHole > 0.002) {
      vec2 dRaw = p - uC;

      // Metallic fluid surface ripple distortion when hovering above the black hole
      float ptrDist = length(p - uPtr);
      float fluidWave = 0.0;
      if (uHover > 0.005) {
        float nFluid = noise(dRaw * 14.0 - vec2(uTime * 0.9, uTime * 0.6));
        fluidWave = sin(length(dRaw) * 42.0 - uTime * 4.2 + nFluid * 5.0) * 0.5 + 0.5;
        float ptrPull = exp(-ptrDist * ptrDist * 22.0);
        dRaw += normalize(dRaw - (uPtr - uC) + 1e-5) * (nFluid - 0.5) * 0.018 * uHover * (0.5 + ptrPull);
      }

      vec2 d = rotate2D(dRaw, TILT);
      float r = length(dRaw);

      float corona = exp(-radial * 3.6) * 0.14 * uHole;
      col += mix(violet, coral, 0.4) * corona;

      // 1. Main tilted accretion disc
      vec2 e = vec2(d.x, d.y / 0.20);
      float rd = length(e);
      float angle = atan(e.y, e.x);

      float innerFade = smoothstep(1.12 * rs, 1.48 * rs, rd);
      float outerFade = 1.0 - smoothstep(2.2 * rs, 4.4 * rs, rd);
      float discBand = innerFade * outerFade;

      float stream = plasmaStream(rd, angle, rs, uTime);
      float doppler = 0.38 + 0.82 * pow(0.5 + 0.5 * cos(angle - 0.35), 1.6);

      float tempT = 1.0 - smoothstep(1.2 * rs, 3.6 * rs, rd);
      vec3 discCol = mix(violet, coral, smoothstep(0.15, 0.6, tempT));
      discCol = mix(discCol, goldWarm, smoothstep(0.45, 0.82, tempT));
      discCol = mix(discCol, whiteHot, smoothstep(0.72, 1.0, tempT) * doppler);
      discCol += cyanEdge * (1.0 - tempT) * sin(angle * 3.0 + rd * 40.0) * 0.08;

      // Liquid-metal chrome sheen on disc when hovered
      if (uHover > 0.005) {
        float spec = pow(fluidWave, 3.0);
        vec3 mercuryCol = mix(vec3(0.18, 0.20, 0.30), chromeHi, spec);
        discCol = mix(discCol, mercuryCol + cyanEdge * 0.18 * spec, uHover * 0.65);
      }

      float discIntensity = discBand * (0.25 + 0.95 * stream) * doppler * smoothstep(0.0, 0.22, uHole);

      // 2. Relativistic lensed upper & lower arcs
      vec2 eUpper = vec2(d.x, (d.y - 0.12 * rs) / 0.88);
      float rUpper = length(eUpper);
      float upperBand = exp(-pow((rUpper - 1.28 * rs) / (0.16 * rs + 1e-4), 2.0)) * smoothstep(-0.15 * rs, 0.35 * rs, d.y);
      float upperStream = plasmaStream(rUpper, atan(eUpper.y, eUpper.x), rs, uTime * 0.8);
      vec3 upperCol = mix(coral, whiteHot, 0.65) * upperBand * (0.45 + 0.55 * upperStream) * 1.15;

      vec2 eLower = vec2(d.x, (d.y + 0.06 * rs) / 0.96);
      float rLower = length(eLower);
      float lowerBand = exp(-pow((rLower - 1.16 * rs) / (0.045 * rs + 1e-4), 2.0)) * smoothstep(0.05 * rs, -0.35 * rs, d.y);
      vec3 lowerCol = mix(goldWarm, coral, 0.45) * lowerBand * 0.95;

      // Photon ring
      float photonBand = exp(-pow((r - 1.08 * rs) / (0.032 * rs + 1e-4), 2.0));
      vec3 photonCol = mix(whiteHot, goldWarm, 0.35) * photonBand * (0.85 + 0.45 * uBorn);
      if (uHover > 0.005) {
        photonCol = mix(photonCol, chromeHi * 1.5 * photonBand, uHover * 0.75);
      }

      float behindMask = smoothstep(rs * 0.88, rs * 1.12, r) + step(d.y, 0.0);
      col += discCol * discIntensity * clamp(behindMask, 0.0, 1.0) * 0.85;
      col += (upperCol + lowerCol) * smoothstep(0.0, 0.25, uHole);

      // Event horizon shadow — shifts into rippling liquid mercury core on hover
      float horizonMask = 1.0 - smoothstep(rs - px, rs + px, r);
      vec3 horizonCol = voidCol;
      if (uHover > 0.005) {
        float rimFresnel = smoothstep(rs * 0.35, rs * 0.98, r);
        float liquidSpec = pow(fluidWave, 4.0) * rimFresnel;
        horizonCol = mix(voidCol, vec3(0.08, 0.09, 0.14) + chromeHi * liquidSpec * 0.9, uHover);
      }
      col = mix(col, horizonCol, horizonMask);

      // Front accretion disc
      float frontMask = smoothstep(0.10 * rs, -0.08 * rs, d.y);
      col += discCol * discIntensity * frontMask * 1.15;

      col += photonCol * smoothstep(0.0, 0.2, uHole);
    }

    if (uJet > 0.005) {
      vec2 jd = rotate2D(p - uC, TILT);
      float coneWidth = 0.012 + abs(jd.y) * 0.055;
      float jetBeam = exp(-pow(jd.x / coneWidth, 2.0));
      float jetLength = exp(-abs(jd.y) * 2.2) * smoothstep(0.01, 0.08, abs(jd.y));
      col += mix(violet, whiteHot, 0.5) * jetBeam * jetLength * uJet * 1.45;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const PARTICLE_VERT = /* glsl */ `
  attribute vec3 aSeed;   // x: baseAngle, y: baseRadius, z: flowOffset
  attribute float aSize;
  attribute float aPhase;

  uniform vec2 uRes;
  uniform vec2 uC;
  uniform float uHole;
  uniform float uHover;
  uniform float uTime;
  uniform float uDiffuse;
  uniform vec2 uPtr;
  uniform float uPtrStrength;
  uniform vec2 uKickPos;
  uniform float uKickTime;
  uniform float uKickActive;

  varying float vAlpha;
  varying float vAccent;
  varying float vHover;
  varying vec2 vLocal;
  varying float vGlint;

  const float TILT = -0.46;

  vec2 rotate2D(vec2 v, float a) {
    float c = cos(a);
    float s = sin(a);
    return vec2(v.x * c - v.y * s, v.x * s + v.y * c);
  }

  void main() {
    float aspect = uRes.x / max(uRes.y, 1.0);
    float rs = 0.115 * uHole;

    float baseR = aSeed.y;
    float angle = aSeed.x + uTime * (0.03 + aSeed.z * 0.07);

    // Organic cosmic starfield across the screen (no suction stream)
    float scatterR = uDiffuse * (0.16 + fract(aPhase * 3.17) * 0.52);
    float scatterAng = angle + uDiffuse * sin(aPhase * 12.0 + uTime * 2.0) * 1.25;
    float jitterR = baseR * (0.65 + fract(aPhase * 9.73) * 0.75) + scatterR;
    vec2 localPos = vec2(
      cos(scatterAng) * jitterR * 1.35,
      sin(scatterAng) * jitterR * 0.95
    );

    vec2 p = uC + localPos;

    float te = 0.22 * uHole;
    if (uHole > 0.002) {
      vec2 d = p - uC;
      float r = length(d);
      float push = (te * te) / max(r, 0.02);
      p += normalize(d + 1e-5) * push * 0.45;
    }

    // Pointer repulsion + metallic fluid swirl
    if (uPtrStrength > 0.001) {
      vec2 pd = p - uPtr;
      float pr = length(pd);
      float influence = exp(-pr * pr * 34.0) * uPtrStrength;
      vec2 tangent = vec2(-pd.y, pd.x);
      p += normalize(pd + 1e-5) * influence * (0.09 + uHover * 0.05);
      p += normalize(tangent + 1e-5) * influence * (0.05 + uHover * 0.06);
      vAccent = clamp(influence * 1.6, 0.0, 1.0);
    } else {
      vAccent = 0.0;
    }

    if (uKickActive > 0.5) {
      vec2 kd = p - uKickPos;
      float kr = length(kd);
      float waveRadius = uKickTime * 0.85;
      float ring = exp(-pow((kr - waveRadius) / 0.04, 2.0));
      float decay = max(0.0, 1.0 - uKickTime * 0.7);
      p += normalize(kd + 1e-5) * sin((kr - waveRadius) * 40.0) * 0.025 * ring * decay;
      vAccent = max(vAccent, ring * decay);
    }

    vec2 finalNdc = (p / vec2(aspect, 1.0)) * 2.0;

    float distToHole = length(p - uC);
    float horizonFade = uHole > 0.01 ? smoothstep(rs * 0.92, rs * 1.25, distToHole) : 1.0;
    float twinkle = 0.55 + 0.45 * sin(uTime * 2.0 + aPhase);
    float diffuseFade = 1.0 - uDiffuse * 0.3;

    vAlpha = (0.38 + uHole * 0.58) * horizonFade * twinkle * diffuseFade;
    vHover = uHover;

    vec2 triOffset = position.xy * aSize * vec2(1.0 / aspect, 1.0);
    vLocal = position.xy * 260.0;
    vGlint = step(1.22, aSize);
    gl_Position = vec4(finalNdc + triOffset, 0.92, 1.0);
  }
`;

const PARTICLE_FRAG = /* glsl */ `
  precision mediump float;
  varying float vAlpha;
  varying float vAccent;
  varying float vHover;
  varying vec2 vLocal;
  varying float vGlint;
  void main() {
    if (vAlpha < 0.01) discard;
    float d = length(vLocal);
    float spike = max(
      exp(-abs(vLocal.x) * 6.5) * exp(-abs(vLocal.y) * 1.1),
      exp(-abs(vLocal.y) * 6.5) * exp(-abs(vLocal.x) * 1.1)
    );
    float shape = mix(smoothstep(1.1, 0.1, d), max(smoothstep(0.9, 0.05, d), spike), vGlint);
    float alpha = vAlpha * shape;
    if (alpha < 0.01) discard;
    vec3 violet = vec3(0.369, 0.294, 1.0);
    vec3 pink   = vec3(1.0, 0.302, 0.553);
    vec3 white  = vec3(1.0, 0.949, 0.973);
    vec3 chrome = vec3(0.90, 0.95, 1.0);
    vec3 col = mix(mix(violet, pink, vGlint), white, clamp(vAccent + 0.35, 0.0, 1.0));
    col = mix(col, chrome, vHover * 0.65);
    gl_FragColor = vec4(col, alpha);
  }
`;

export function BlackHolePass({ starScale = 1 }: { starScale?: number }) {
  const { size } = useThree();
  const quadMatRef = useRef<THREE.ShaderMaterial>(null);
  const particleMatRef = useRef<THREE.ShaderMaterial>(null);
  const particleMeshRef = useRef<THREE.InstancedMesh>(null);
  const hoverSmoothRef = useRef(0);

  const bgColorVec = useMemo(() => new THREE.Color(COLORS.void), []);
  const activeParticles = Math.max(2500, Math.floor(PARTICLE_COUNT * starScale));

  const particleGeometry = useMemo(() => {
    const geom = new THREE.InstancedBufferGeometry();
    const verts = new Float32Array([
      -0.0042, -0.0042, 0,
       0.0042, -0.0042, 0,
       0.0042,  0.0042, 0,
      -0.0042, -0.0042, 0,
       0.0042,  0.0042, 0,
      -0.0042,  0.0042, 0,
    ]);
    geom.setAttribute("position", new THREE.BufferAttribute(verts, 3));

    const seeds = new Float32Array(PARTICLE_COUNT * 3);
    const sizes = new Float32Array(PARTICLE_COUNT);
    const phases = new Float32Array(PARTICLE_COUNT);

    let seed = 4242;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const angle = rand() * Math.PI * 2;
      // Wide, irregular non-circular distribution across the viewport
      const r = 0.08 + Math.pow(rand(), 1.15) * 1.15;
      seeds[i * 3] = angle;
      seeds[i * 3 + 1] = r;
      seeds[i * 3 + 2] = rand();
      sizes[i] = 0.4 + rand() * 1.1;
      phases[i] = rand() * Math.PI * 2;
    }

    geom.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 3));
    geom.setAttribute("aSize", new THREE.InstancedBufferAttribute(sizes, 1));
    geom.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phases, 1));
    geom.instanceCount = PARTICLE_COUNT;

    return geom;
  }, []);

  const quadUniforms = useMemo(
    () => ({
      uRes: { value: new THREE.Vector2(1280, 720) },
      uC: { value: new THREE.Vector2(0, 0) },
      uHole: { value: 0 },
      uBorn: { value: 0 },
      uJet: { value: 0 },
      uHover: { value: 0 },
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uBgColor: { value: new THREE.Color(COLORS.void) },
      uPtr: { value: new THREE.Vector2(0, 0) },
      uPtrStrength: { value: 0 },
      uKickPos: { value: new THREE.Vector2(0, 0) },
      uKickTime: { value: 0 },
      uKickActive: { value: 0 },
    }),
    []
  );

  const particleUniforms = useMemo(
    () => ({
      uRes: { value: new THREE.Vector2(1280, 720) },
      uC: { value: new THREE.Vector2(0, 0) },
      uHole: { value: 0 },
      uHover: { value: 0 },
      uTime: { value: 0 },
      uDiffuse: { value: 0 },
      uPtr: { value: new THREE.Vector2(0, 0) },
      uPtrStrength: { value: 0 },
      uKickPos: { value: new THREE.Vector2(0, 0) },
      uKickTime: { value: 0 },
      uKickActive: { value: 0 },
    }),
    []
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const aspect = size.width / Math.max(size.height, 1);
    const cX = stage.clockCenterNDC.x * 0.5 * aspect;
    const cY = stage.clockCenterNDC.y * 0.5;

    const ptrX = stage.pointer.x * 0.5 * aspect;
    const ptrY = stage.pointer.y * 0.5;

    // Detect pointer hovering over the black hole for metallic fluid characteristics
    const distToHole = Math.hypot(ptrX - cX, ptrY - cY);
    const isHoveringHole =
      stage.hole > 0.15 && stage.pointer.active && distToHole < 0.28 * stage.hole + 0.08;
    const targetHover = isHoveringHole ? 1 : 0;
    hoverSmoothRef.current += (targetHover - hoverSmoothRef.current) * (1 - Math.pow(0.01, dt));

    if (isHoveringHole) {
      stage.hoverLabel = "Event horizon";
      stage.hoverKind = "gold";
    } else if (stage.hoverLabel === "Event horizon") {
      stage.hoverLabel = "";
      stage.hoverKind = "default";
    }

    const scrollImpulse = Math.min(1, Math.abs(stage.vel) * 28);
    if (scrollImpulse > stage.diffuse) {
      stage.diffuse = Math.min(1, stage.diffuse + (scrollImpulse - stage.diffuse) * 0.35);
    } else {
      stage.diffuse = Math.max(0, stage.diffuse - dt * 0.28);
    }

    if (stage.kick.active) {
      stage.kick.time += dt;
      if (stage.kick.time > 1.5) {
        stage.kick.active = false;
      }
    }

    const kickX = stage.kick.x * 0.5 * aspect;
    const kickY = stage.kick.y * 0.5;

    const { bg } = getBackgroundAtProgress(stage.p);
    bgColorVec.set(bg);

    const t = state.clock.getElapsedTime();

    if (quadMatRef.current) {
      const u = quadMatRef.current.uniforms;
      u.uRes.value.set(size.width, size.height);
      u.uC.value.set(cX, cY);
      u.uHole.value = stage.hole;
      u.uBorn.value = stage.born;
      u.uJet.value = stage.jet;
      u.uHover.value = hoverSmoothRef.current;
      u.uTime.value = t;
      u.uProgress.value = stage.p;
      u.uBgColor.value.copy(bgColorVec);
      u.uPtr.value.set(ptrX, ptrY);
      u.uPtrStrength.value = stage.pointer.strength;
      u.uKickPos.value.set(kickX, kickY);
      u.uKickTime.value = stage.kick.time;
      u.uKickActive.value = stage.kick.active ? 1 : 0;
    }

    if (particleMatRef.current) {
      const u = particleMatRef.current.uniforms;
      u.uRes.value.set(size.width, size.height);
      u.uC.value.set(cX, cY);
      u.uHole.value = stage.hole;
      u.uHover.value = hoverSmoothRef.current;
      u.uTime.value = t;
      u.uDiffuse.value = stage.diffuse;
      u.uPtr.value.set(ptrX, ptrY);
      u.uPtrStrength.value = stage.pointer.strength;
      u.uKickPos.value.set(kickX, kickY);
      u.uKickTime.value = stage.kick.time;
      u.uKickActive.value = stage.kick.active ? 1 : 0;
    }

    if (particleMeshRef.current) {
      particleMeshRef.current.count = activeParticles;
      particleMeshRef.current.frustumCulled = false;
    }
  });

  return (
    <>
      <mesh renderOrder={-10} frustumCulled={false}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial
          ref={quadMatRef}
          vertexShader={BLACK_HOLE_VERT}
          fragmentShader={BLACK_HOLE_FRAG}
          uniforms={quadUniforms}
          depthTest={false}
          depthWrite={false}
        />
      </mesh>

      <instancedMesh
        ref={particleMeshRef}
        args={[particleGeometry, undefined, PARTICLE_COUNT]}
        renderOrder={-5}
        frustumCulled={false}
      >
        <shaderMaterial
          ref={particleMatRef}
          vertexShader={PARTICLE_VERT}
          fragmentShader={PARTICLE_FRAG}
          uniforms={particleUniforms}
          transparent
          depthTest={false}
          depthWrite={false}
        />
      </instancedMesh>
    </>
  );
}
