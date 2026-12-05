"use client";

import { useEffect, useRef, useState } from "react";
import { stage } from "@/lib/stage";

export function CustomCursor() {
  const cursorRef = useRef<HTMLDivElement>(null);
  const [label, setLabel] = useState("");
  const [kind, setKind] = useState<typeof stage.hoverKind>("default");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const isFine = window.matchMedia("(pointer: fine)").matches;
    if (!isFine || stage.reducedMotion) return;

    document.body.classList.add("has-custom-cursor");

    let rafId = 0;
    let cx = -100;
    let cy = -100;

    rafId = requestAnimationFrame(() => {
      setVisible(true);
    });

    const update = () => {
      cx += (stage.pointer.clientX - cx) * 0.24;
      cy += (stage.pointer.clientY - cy) * 0.24;

      if (cursorRef.current) {
        cursorRef.current.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      }

      if (stage.hoverLabel !== label) setLabel(stage.hoverLabel);
      if (stage.hoverKind !== kind) setKind(stage.hoverKind);

      rafId = requestAnimationFrame(update);
    };

    rafId = requestAnimationFrame(update);
    return () => {
      cancelAnimationFrame(rafId);
      document.body.classList.remove("has-custom-cursor");
    };
  }, [label, kind]);

  if (!visible) return null;

  const isExpanded = kind !== "default" || label.length > 0;
  const isGold = kind === "gold";

  return (
    <div
      ref={cursorRef}
      aria-hidden="true"
      className="fixed top-0 left-0 z-50 pointer-events-none -translate-x-1/2 -translate-y-1/2"
      style={{ willChange: "transform" }}
    >
      <div
        className="flex items-center justify-center rounded-full border transition-transform duration-150"
        style={{
          width: isExpanded ? 54 : 30,
          height: isExpanded ? 54 : 30,
          marginLeft: isExpanded ? -27 : -15,
          marginTop: isExpanded ? -27 : -15,
          borderColor: isGold ? "#B8F200" : "var(--fg)",
          backgroundColor: isGold
            ? "rgba(184, 242, 0, 0.18)"
            : isExpanded
              ? "rgba(239, 242, 232, 0.14)"
              : "transparent",
          backdropFilter: isExpanded ? "blur(2px)" : "none",
        }}
      />
      {label && (
        <span
          className="mono-label absolute left-1/2 -translate-x-1/2 top-full mt-2 whitespace-nowrap px-2.5 py-1 rounded-full border"
          style={{
            backgroundColor: isGold ? "#B8F200" : "var(--bg)",
            color: isGold ? "#0B0D09" : "var(--fg)",
            borderColor: isGold ? "#0B0D09" : "var(--border-col)",
            fontSize: "11px",
          }}
        >
          {label}
        </span>
      )}
    </div>
  );
}
