"use client";

import { useEffect, useRef } from "react";
import { stage } from "@/lib/stage";

export function HalftoneOverlay({ triggerKey }: { triggerKey: number }) {
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (triggerKey === 0 || stage.reducedMotion) return;
    const el = overlayRef.current;
    if (!el) return;

    const grid = stage.isPhone ? 12 : 15;
    let start: number | null = null;
    let rafId = 0;

    const step = (ts: number) => {
      if (start === null) start = ts;
      const elapsed = (ts - start) / 1000;
      const duration = 1.0;
      const t = Math.min(1, elapsed / duration);

      // Grow 0 -> 9.4px then shrink 9.4px -> 0
      const radius = t < 0.5 ? (t * 2) * 9.4 : (1 - (t - 0.5) * 2) * 9.4;
      const mask = `radial-gradient(circle, #000 ${radius.toFixed(2)}px, transparent ${(radius + 0.6).toFixed(2)}px)`;

      el.style.opacity = "1";
      el.style.maskImage = mask;
      el.style.webkitMaskImage = mask;
      el.style.maskSize = `${grid}px ${grid}px`;
      el.style.webkitMaskSize = `${grid}px ${grid}px`;

      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        el.style.opacity = "0";
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [triggerKey]);

  return (
    <div
      ref={overlayRef}
      aria-hidden="true"
      className="fixed inset-0 z-30 pointer-events-none opacity-0"
      style={{
        backgroundColor: "var(--bg)",
      }}
    />
  );
}
