"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { stage } from "@/lib/stage";
import { BlackHolePass } from "./scene/BlackHolePass";
import { BrassClock } from "./scene/BrassClock";
import { OrbitingChoices } from "./scene/OrbitingChoices";
import { TimePlanets } from "./scene/TimePlanets";
import { Astronaut } from "./scene/Astronaut";

function PerformanceMonitor({
  onDegrade,
}: {
  onDegrade: () => void;
}) {
  const timesRef = useRef<number[]>([]);
  const degradedRef = useRef(false);

  useFrame((_, delta) => {
    if (degradedRef.current) return;
    const ms = delta * 1000;
    if (ms > 100) return; // ignore tab-switch spikes
    timesRef.current.push(ms);
    if (timesRef.current.length >= 90) {
      const avg =
        timesRef.current.reduce((a, b) => a + b, 0) / timesRef.current.length;
      timesRef.current = [];
      if (avg > 26) {
        degradedRef.current = true;
        onDegrade();
      }
    }
  });

  return null;
}

export default function SceneCanvas({
  fontsReady,
  onSelectChoice,
}: {
  fontsReady: boolean;
  onSelectChoice: (index: number, clientX: number, clientY: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [degraded, setDegraded] = useState(false);
  const [isPhone, setIsPhone] = useState(false);

  useEffect(() => {
    const checkPhone = () => {
      const phone = window.innerWidth < 700;
      setIsPhone(phone);
      stage.isPhone = phone;
    };
    checkPhone();
    window.addEventListener("resize", checkPhone);
    return () => window.removeEventListener("resize", checkPhone);
  }, []);

  useEffect(() => {
    const onVis = () => setPaused(document.hidden);
    document.addEventListener("visibilitychange", onVis);

    let obs: IntersectionObserver | null = null;
    if (containerRef.current && "IntersectionObserver" in window) {
      obs = new IntersectionObserver(
        ([entry]) => {
          if (!document.hidden) {
            setPaused(!entry.isIntersecting);
          }
        },
        { threshold: 0.01 }
      );
      obs.observe(containerRef.current);
    }

    return () => {
      document.removeEventListener("visibilitychange", onVis);
      obs?.disconnect();
    };
  }, []);

  const maxDpr = degraded ? 1 : isPhone ? 1.5 : 1.75;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none"
    >
      <Canvas
        dpr={[1, maxDpr]}
        camera={{ fov: 40, position: [0, 0, 11], near: 0.1, far: 100 }}
        frameloop={paused ? "never" : stage.reducedMotion ? "demand" : "always"}
        gl={{
          antialias: !degraded,
          powerPreference: "high-performance",
          alpha: false,
        }}
      >
        <PerformanceMonitor onDegrade={() => setDegraded(true)} />
        <BlackHolePass starScale={degraded ? 0.5 : 1} />
        <Suspense fallback={null}>
          <TimePlanets />
        </Suspense>
        <Suspense fallback={null}>
          <BrassClock fontsReady={fontsReady} />
        </Suspense>
        <Suspense fallback={null}>
          <Astronaut />
        </Suspense>
        <OrbitingChoices onSelectChoice={onSelectChoice} />
      </Canvas>
    </div>
  );
}
