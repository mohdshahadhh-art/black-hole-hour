"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { stage, COLORS, getBackgroundAtProgress } from "@/lib/stage";

const PARTICLE_COUNT = 14000;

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
  uniform float uTime;
  uniform float uTilt;    // interactive tilt angle
  uniform float uProgress;
  uniform vec3 uBgColor;
  uniform vec2 uPtr;      // pointer in aspect-corrected coords
  uniform float uPtrStrength;
  uniform vec2 uKickPos;
  uniform float uKickTime;
  uniform float uKickActive;

  const float PI = 3.14159265359;
  const float TWO_PI = 6.28318530718;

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

  void main() {
    float aspect = uRes.x / max(uRes.y, 1.0);
    vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);

    float te = 0.22 * uHole;
    float rs = 0.11 * uHole;
    float px = 1.5 / max(uRes.y, 1.0);

    // Apply black hole gravitational lens
    vec2 src = lensUV(p, uC, te, 1.0);

    // Apply pointer tiny gravity well (te = 0.03)
    if (uPtrStrength > 0.001) {
      src = lensUV(src, uPtr, 0.03 * uPtrStrength, 1.0);
    }

    // Apply click gravitational wave ring
    if (uKickActive > 0.5) {
      vec2 kd = src - uKickPos;
      float kr = length(kd);
      float waveRadius = uKickTime * 0.85;
      float ring = exp(-pow((kr - waveRadius) / 0.035, 2.0));
      float decay = max(0.0, 1.0 - uKickTime * 0.7);
      src += normalize(kd + 1e-5) * sin((kr - waveRadius) * 45.0) * 0.008 * ring * decay;
    }

    // Acid-Lime & Obsidian palette
    vec3 voidCol  = vec3(0.0235, 0.0275, 0.0196); // #060705
    vec3 limeCol  = vec3(0.7216, 0.9490, 0.0);    // #B8F200
    vec3 emberCol = vec3(0.6118, 0.8784, 0.0);    // #9CE000
    vec3 whiteHot = vec3(0.9569, 1.0, 0.8392);    // #F4FFD6

    float radial = length(src - uC);
    vec3 col = uBgColor * (1.0 - 0.08 * smoothstep(0.0, 0.85, radial));

    if (uHole > 0.002) {
      vec2 dRaw = p - uC;
      vec2 d = rotate2D(dRaw, uTilt);
      float r = length(dRaw);

      // Spacetime gravity-well wireframe grid (Reference Image 2)
      // Warps polar/funnel coordinates down into the singularity
      vec2 gridP = rotate2D(src - uC, uTilt * 0.75);
      float gr = length(gridP);
      float funnelDepth = 0.14 * uHole / (gr + 0.06);
      float warpedR = log(max(gr, 0.015)) * 7.5 + funnelDepth * 2.2 - uTime * 0.25;
      float warpedA = atan(gridP.y, gridP.x) + funnelDepth * 0.35;

      float ringLine = abs(fract(warpedR) - 0.5);
      float spokeLine = abs(fract(warpedA * 18.0 / TWO_PI) - 0.5);
      float ringMask = 1.0 - smoothstep(0.02, 0.065, ringLine);
      float spokeMask = 1.0 - smoothstep(0.018, 0.055, spokeLine);
      float gridMask = max(ringMask, spokeMask) * smoothstep(rs * 0.9, rs * 1.4, gr) * (1.0 - smoothstep(0.55, 1.05, gr));
      col += mix(whiteHot, limeCol, 0.35) * gridMask * 0.18 * smoothstep(0.05, 0.45, uHole);

      // Subtle lensed acid-lime corona
      float dustGlow = exp(-radial * 3.2) * 0.11 * uHole;
      col += mix(emberCol, limeCol, uBorn) * dustGlow;

      // Tilted accretion disc with logarithmic spiral streaks (Reference Image 1)
      vec2 e = vec2(d.x, d.y / 0.24);
      float rd = length(e);
      float angle = atan(e.y, e.x);

      // 24 angular segments + spiral twist
      float spiralTwist = log(max(rd, 0.02)) * 2.4;
      float normAngle = mod(angle + spiralTwist + PI, TWO_PI) / TWO_PI;
      float rotAngle = normAngle + uTime * 0.075;
      float segVal = rotAngle * 24.0;
      float segFrac = fract(segVal);
      float segMask = smoothstep(0.02, 0.16, segFrac) * smoothstep(0.98, 0.84, segFrac);

      // Fine fibrous streaks inside disc
      float streak = 0.65 + 0.35 * sin(rd * 95.0 - uTime * 2.0 + angle * 4.0);

      // Radial band 1.35*rs to 4.2*rs
      float innerFade = smoothstep(1.32 * rs, 1.65 * rs, rd);
      float outerFade = 1.0 - smoothstep(2.6 * rs, 4.2 * rs, rd);
      float discBand = innerFade * outerFade;

      // Doppler brighten one side
      float doppler = 0.6 + 0.4 * cos(angle);

      float tempT = 1.0 - smoothstep(1.4 * rs, 3.8 * rs, rd);
      vec3 discCol = mix(emberCol, whiteHot, tempT);

      // When born > 0: segment 24 runs against rotation in bright Acid Lime
      if (uBorn > 0.01) {
        float counterAngle = normAngle - uTime * 0.095;
        float cSeg = fract(counterAngle * 24.0);
        float cIdx = floor(mod(counterAngle * 24.0, 24.0));
        if (cIdx > 22.5) {
          float cMask = smoothstep(0.02, 0.18, cSeg) * smoothstep(0.98, 0.82, cSeg);
          discCol = mix(discCol, limeCol * 1.5, uBorn * cMask);
        }
      }

      float behindMask = 1.0 - smoothstep(rs * 0.9, rs * 1.15, r) * step(0.0, d.y);
      float discAlpha = discBand * (0.35 + 0.65 * segMask) * streak * doppler * smoothstep(0.0, 0.22, uHole);

      // Second lensed arc bending over top and under bottom
      vec2 eLensed = vec2(d.x, d.y / 0.9);
      float rLensed = length(eLensed);
      float arcBand = exp(-pow((rLensed - 1.32 * rs) / (0.15 * rs + 1e-4), 2.0));
      float arcAngle = atan(eLensed.y, eLensed.x);
      float arcSeg = fract((mod(arcAngle + PI, TWO_PI) / TWO_PI + uTime * 0.075) * 24.0);
      float arcSegMask = smoothstep(0.02, 0.18, arcSeg) * smoothstep(0.98, 0.82, arcSeg);
      float arcDoppler = 0.6 + 0.4 * cos(arcAngle);
      vec3 arcCol = mix(limeCol, whiteHot, 0.65) * arcBand * (0.4 + 0.6 * arcSegMask) * arcDoppler * smoothstep(0.0, 0.28, uHole);

      // Photon ring at r ~ 1.5 * rs
      float photonStrength = mix(0.7, 1.45, smoothstep(0.15, 0.55, uProgress));
      float photonBand = exp(-pow((r - 1.5 * rs) / (0.04 * rs + 1e-4), 2.0));
      vec3 photonCol = mix(whiteHot, limeCol, uBorn) * photonBand * photonStrength * smoothstep(0.0, 0.16, uHole);

      col += discCol * discAlpha * (1.0 - behindMask) * 0.72;
      col += arcCol * 0.9;

      // Event horizon pure Void for r < rs
      float horizonMask = 1.0 - smoothstep(rs - px, rs + px, r);
      col = mix(col, voidCol, horizonMask);

      // Front disc
      float frontMask = smoothstep(0.04, -0.06, d.y);
      col += discCol * discAlpha * frontMask * 1.0;

      col += photonCol;
    }

    // Tilted polar vertical jet
    if (uJet > 0.005) {
      vec2 jd = rotate2D(p - uC, uTilt);
      float coneWidth = 0.012 + abs(jd.y) * 0.055;
      float jetBeam = exp(-pow(jd.x / coneWidth, 2.0));
      float jetLength = exp(-abs(jd.y) * 2.2) * smoothstep(0.01, 0.08, abs(jd.y));
      col += limeCol * jetBeam * jetLength * uJet * 1.45;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const PARTICLE_VERT = /* glsl */ `
  attribute vec3 aSeed;   // x: baseAngle, y: baseRadius, z: arm/speed
  attribute float aSize;
  attribute float aPhase;

  uniform vec2 uRes;
  uniform vec2 uC;        // hole/watch center in aspect-corrected coords
  uniform float uHole;
  uniform float uTime;
  uniform float uTilt;
  uniform float uDiffuse; // 0..1 scroll diffusion energy
  uniform vec2 uPtr;
  uniform float uPtrStrength;
  uniform vec2 uKickPos;
  uniform float uKickTime;
  uniform float uKickActive;

  varying float vAlpha;
  varying float vAccent;

  vec2 rotate2D(vec2 v, float a) {
    float c = cos(a);
    float s = sin(a);
    return vec2(v.x * c - v.y * s, v.x * s + v.y * c);
  }

  void main() {
    float aspect = uRes.x / max(uRes.y, 1.0);

    // Multi-arm logarithmic spiral vortex (Reference Image 1 & 3)
    float baseR = aSeed.y;
    float orbitR = baseR * mix(1.0, 0.76, uHole);
    float spiralWrap = log(max(orbitR, 0.02)) * 2.6 * (0.35 + uHole * 0.85);
    float angle = aSeed.x + spiralWrap + uTime * (0.09 + aSeed.z * 0.16) * (1.0 + uHole * 1.5);

    // Scatter outward when scrolling (uDiffuse), slowly regenerates when idle
    float scatterR = uDiffuse * (0.22 + fract(aPhase * 3.17) * 0.62);
    float scatterAng = angle + uDiffuse * sin(aPhase * 12.0 + uTime * 2.0) * 1.45;

    vec2 localPos = vec2(
      cos(scatterAng) * (orbitR + scatterR),
      sin(scatterAng) * (orbitR + scatterR) * mix(0.86, 0.34, uHole * 0.78)
    );
    localPos = rotate2D(localPos, uTilt * mix(0.35, 1.0, uHole));

    vec2 p = uC + localPos;

    // Gravitational lensing around black hole
    float te = 0.22 * uHole;
    float rs = 0.11 * uHole;
    if (uHole > 0.002) {
      vec2 d = p - uC;
      float r = length(d);
      float push = (te * te) / max(r, 0.02);
      p += normalize(d + 1e-5) * push * 0.55;
    }

    // Interactive pointer repulsion + vortex swirl
    if (uPtrStrength > 0.001) {
      vec2 pd = p - uPtr;
      float pr = length(pd);
      float influence = exp(-pr * pr * 34.0) * uPtrStrength;
      vec2 tangent = vec2(-pd.y, pd.x);
      p += normalize(pd + 1e-5) * influence * 0.1;
      p += normalize(tangent + 1e-5) * influence * 0.06;
      vAccent = clamp(influence * 1.6, 0.0, 1.0);
    } else {
      vAccent = 0.0;
    }

    // Click gravitational wave
    if (uKickActive > 0.5) {
      vec2 kd = p - uKickPos;
      float kr = length(kd);
      float waveRadius = uKickTime * 0.85;
      float ring = exp(-pow((kr - waveRadius) / 0.04, 2.0));
      float decay = max(0.0, 1.0 - uKickTime * 0.7);
      p += normalize(kd + 1e-5) * sin((kr - waveRadius) * 40.0) * 0.028 * ring * decay;
      vAccent = max(vAccent, ring * decay);
    }

    vec2 finalNdc = (p / vec2(aspect, 1.0)) * 2.0;

    // Occlude inside event horizon
    float vis = uHole > 0.01 ? smoothstep(rs * 0.92, rs * 1.18, length(p - uC)) : 1.0;
    float twinkle = 0.55 + 0.45 * sin(uTime * 2.2 + aPhase);
    float diffuseFade = 1.0 - uDiffuse * 0.35;
    vAlpha = (0.35 + uHole * 0.58) * vis * twinkle * diffuseFade;

    vec2 triOffset = position.xy * aSize * vec2(1.0 / aspect, 1.0);
    gl_Position = vec4(finalNdc + triOffset, 0.92, 1.0);
  }
`;

const PARTICLE_FRAG = /* glsl */ `
  precision mediump float;
  varying float vAlpha;
  varying float vAccent;
  void main() {
    if (vAlpha < 0.01) discard;
    vec3 bone = vec3(0.937, 0.949, 0.910); // #EFF2E8
    vec3 lime = vec3(0.722, 0.949, 0.0);   // #B8F200
    vec3 col = mix(bone, lime, clamp(vAccent + 0.35, 0.0, 1.0));
    gl_FragColor = vec4(col, vAlpha);
  }
`;

export function BlackHolePass({ starScale = 1 }: { starScale?: number }) {
  const { size } = useThree();
  const quadMatRef = useRef<THREE.ShaderMaterial>(null);
  const particleMatRef = useRef<THREE.ShaderMaterial>(null);
  const particleMeshRef = useRef<THREE.InstancedMesh>(null);

  const bgColorVec = useMemo(() => new THREE.Color(COLORS.void), []);

  const activeParticles = Math.max(3500, Math.floor(PARTICLE_COUNT * starScale));

  const particleGeometry = useMemo(() => {
    const geom = new THREE.InstancedBufferGeometry();
    const verts = new Float32Array([
      0, 0.0036, 0,
      -0.003, -0.0024, 0,
      0.003, -0.0024, 0,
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
      // Cluster into 4 spiral arms + ambient halo
      const arm = i % 4;
      const armOffset = (arm / 4) * Math.PI * 2;
      const angle = armOffset + (rand() - 0.5) * 1.15;
      const r = 0.075 + Math.pow(rand(), 0.72) * 0.78;
      seeds[i * 3] = angle;
      seeds[i * 3 + 1] = r;
      seeds[i * 3 + 2] = rand();
      sizes[i] = 0.38 + rand() * 1.05;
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
      uTime: { value: 0 },
      uTilt: { value: -0.32 },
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
      uTime: { value: 0 },
      uTilt: { value: -0.32 },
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

    // Interactive black hole tilt spring around -0.32 rad
    if (!stage.isDraggingHole) {
      const targetTilt = -0.32;
      const acc = -8 * (stage.holeTilt - targetTilt) - 1.4 * stage.holeTiltVel;
      stage.holeTiltVel += acc * dt;
      stage.holeTilt += stage.holeTiltVel * dt;
    }

    // Scroll diffusion spikes on scroll velocity and slowly regenerates when idle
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
      u.uTime.value = t;
      u.uTilt.value = stage.holeTilt;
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
      u.uTime.value = t;
      u.uTilt.value = stage.holeTilt;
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
