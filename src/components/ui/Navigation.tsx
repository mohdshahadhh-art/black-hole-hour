"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import { getChapterInfo, stage } from "@/lib/stage";

interface NavigationProps {
  onJumpTo: (selector: string) => void;
}

export function Navigation({ onJumpTo }: NavigationProps) {
  const handRef = useRef<SVGLineElement>(null);
  const arcRef = useRef<SVGPathElement>(null);
  const [statusText, setStatusText] = useState("hour 0.0 / 25 · Overview");

  useEffect(() => {
    let rafId = 0;
    let last = performance.now();
    let angle = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      // UI clock ticks at dilated stage.time rate
      angle += dt * 36 * stage.time;
      if (handRef.current) {
        handRef.current.setAttribute("transform", `rotate(${angle % 360} 12 12)`);
      }

      if (arcRef.current) {
        const len = 180;
        const dash = len * Math.max(0.02, Math.min(1, stage.p));
        arcRef.current.style.strokeDashoffset = `${len - dash}`;
      }

      const info = getChapterInfo(stage.p);
      setStatusText(`hour ${info.hourDisplay} / 25 · ${info.label}`);

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <>
      <header className="fixed top-4 left-0 right-0 z-40 px-4 md:px-8 pointer-events-none">
        <div className="max-w-[1560px] mx-auto flex items-center justify-between gap-4">
          <nav
            aria-label="Primary"
            className="pointer-events-auto flex items-center gap-3 md:gap-5 px-4 md:px-5 h-[50px] rounded-full border-2 border-[#F4F2FA] bg-[#0D0B1A]/95 text-[#F4F2FA] shadow-[4px_4px_0_0_#5E4BFF]"
          >
            <a
              href="#opening"
              onClick={(e) => {
                e.preventDefault();
                onJumpTo("#opening");
              }}
              className="flex items-center gap-2 font-serif text-lg tracking-tight whitespace-nowrap"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <line ref={handRef} x1="12" y1="12" x2="12" y2="6" strokeLinecap="round" />
              </svg>
              <span>Horizon Labs · 25h</span>
            </a>

            <div className="hidden md:flex items-center gap-4 text-[13px] font-medium">
              <button
                type="button"
                onClick={() => onJumpTo("#opening")}
                className="hover:opacity-65 cursor-pointer"
              >
                Overview
              </button>
              <button
                type="button"
                onClick={() => onJumpTo("#discovery")}
                className="hover:opacity-65 cursor-pointer"
              >
                Discovery
              </button>
              <button
                type="button"
                onClick={() => onJumpTo("#squeeze")}
                className="hover:opacity-65 cursor-pointer"
              >
                The squeeze
              </button>
              <button
                type="button"
                onClick={() => onJumpTo("#twenty-fifth")}
                className="hover:opacity-65 cursor-pointer"
              >
                The 25th hour
              </button>
              <button
                type="button"
                onClick={() => onJumpTo("#reserve")}
                className="hover:opacity-65 cursor-pointer"
              >
                Reserve
              </button>
            </div>
          </nav>

          <button
            type="button"
            onClick={() => onJumpTo("#reserve")}
            className="pointer-events-auto btn-pill btn-pill-accent text-[13px] !h-[46px] !px-5 hidden sm:inline-flex"
          >
            <span>Claim your hour</span>
            <ArrowDown className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Screen edge progress arc + mono status */}
      <div
        aria-hidden="true"
        className="fixed bottom-5 right-5 z-40 pointer-events-none hidden sm:flex items-center gap-3"
      >
        <span className="mono-label opacity-80">{statusText}</span>
        <svg width="34" height="34" viewBox="0 0 64 64" className="-rotate-90">
          <circle
            cx="32"
            cy="32"
            r="28"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.18"
            strokeWidth="3"
          />
          <path
            ref={arcRef}
            d="M32 4 A28 28 0 1 1 31.99 4"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="3"
            strokeDasharray="180"
            strokeDashoffset="180"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </>
  );
}
