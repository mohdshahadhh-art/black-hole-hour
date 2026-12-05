"use client";

import { useEffect, useRef } from "react";
import { COLORS, stage } from "@/lib/stage";

export function NoWebGLFallback({
  isReducedMotion = false,
}: {
  isReducedMotion?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = 440;
    canvas.width = size;
    canvas.height = size;
    const cx = size / 2;
    const cy = size / 2;

    // Outer case (no chain)
    ctx.beginPath();
    ctx.arc(cx, cy, 148, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.brass;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#56633E";
    ctx.stroke();

    // Bone dial
    ctx.beginPath();
    ctx.arc(cx, cy, 130, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.paper;
    ctx.fill();

    // 25 marks (24 ink + 1 acid-lime)
    const count = isReducedMotion || stage.born > 0.5 ? 25 : 24;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 - Math.PI / 2;
      const is25th = i === 24;
      ctx.save();
      ctx.translate(cx + Math.cos(ang) * 112, cy + Math.sin(ang) * 112);
      ctx.rotate(ang + Math.PI / 2);
      ctx.fillStyle = is25th ? COLORS.aurum : COLORS.ink;
      ctx.fillRect(is25th ? -3 : -1.5, -8, is25th ? 6 : 3, is25th ? 18 : 14);
      ctx.restore();
    }

    // Hands (1 : 1.618)
    ctx.strokeStyle = COLORS.ink;
    ctx.lineCap = "round";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx - 38, cy - 38);
    ctx.stroke();

    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 62, cy - 62);
    ctx.stroke();

    // Center dot
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.void;
    ctx.fill();
  }, [isReducedMotion]);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none flex items-center justify-center overflow-hidden"
    >
      {/* Static CSS tilted black hole radial-gradient */}
      <div
        className="absolute w-[340px] h-[340px] rounded-full opacity-40 -rotate-18"
        style={{
          background:
            "radial-gradient(circle, #050506 32%, rgba(216,218,224,0.42) 48%, rgba(255,255,255,0.22) 60%, transparent 72%)",
          filter: "blur(8px)",
        }}
      />
      <canvas
        ref={canvasRef}
        className="relative w-[320px] h-[320px] md:w-[420px] md:h-[420px] opacity-90"
      />
    </div>
  );
}
