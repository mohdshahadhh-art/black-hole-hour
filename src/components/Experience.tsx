"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";
import { ArrowDown, Check, Minus, Plus, Volume2, VolumeX } from "lucide-react";
import {
  CHOICES,
  COLORS,
  SlotName,
  getBackgroundAtProgress,
  stage,
  updateStageFromScroll,
} from "@/lib/stage";
import { clockAudio } from "@/lib/clockAudio";
import { Navigation } from "./ui/Navigation";
import { CustomCursor } from "./ui/CustomCursor";
import { HalftoneOverlay } from "./ui/HalftoneOverlay";
import { NoWebGLFallback } from "./ui/NoWebGLFallback";

gsap.registerPlugin(ScrollTrigger, SplitText);

const SceneCanvas = dynamic(() => import("./SceneCanvas"), {
  ssr: false,
});

const QUARTER_COLORS = ["#5E4BFF", "#FF4D8D", "#8E7BFF", "#F4F2FA"];
const QUARTER_LABELS = ["Quiet", "Learn", "Move", "Rest"];

export function Experience() {
  const rootRef = useRef<HTMLDivElement>(null);
  const lenisRef = useRef<Lenis | null>(null);

  const [fontsReady, setFontsReady] = useState(false);
  const [loaderDone, setLoaderDone] = useState(false);
  const [webglOk, setWebglOk] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  // Interactive states
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [hoveredChoice, setHoveredChoice] = useState<number | null>(null);
  const [quarters, setQuarters] = useState<Array<string | null>>([
    null,
    null,
    null,
    null,
  ]);
  const [years, setYears] = useState(1);
  const [displayHours, setDisplayHours] = useState(365);
  const [displayDays, setDisplayDays] = useState("15.2");
  const counterObjRef = useRef({ hours: 365, days: 15.2 });

  const [email, setEmail] = useState("");
  const [reserved, setReserved] = useState(false);
  const [soundMuted, setSoundMuted] = useState(false);
  const reserveCardRef = useRef<HTMLDivElement>(null);

  // Halftone & Color flood
  const [halftoneKey, setHalftoneKey] = useState(0);
  const lastHalftoneZoneRef = useRef(0);
  const [floodState, setFloodState] = useState<{
    active: boolean;
    color: string;
    x: number;
    y: number;
  }>({ active: false, color: COLORS.aurum, x: 50, y: 50 });

  // 1. Check WebGL + reduced motion + load fonts (1.5s max)
  useEffect(() => {
    const rm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    stage.reducedMotion = rm;

    let glSupported = true;
    try {
      const testCanvas = document.createElement("canvas");
      const gl =
        testCanvas.getContext("webgl2") || testCanvas.getContext("webgl");
      if (!gl) {
        glSupported = false;
        stage.webglSupported = false;
      }
    } catch {
      glSupported = false;
      stage.webglSupported = false;
    }

    queueMicrotask(() => {
      setReducedMotion(rm);
      if (!glSupported) setWebglOk(false);
    });

    const loadFonts = async () => {
      try {
        await Promise.race([
          Promise.all([
            document.fonts.load('500 38px "Bodoni Moda"'),
            document.fonts.load('700 48px "Syne"'),
            document.fonts.load('italic 400 42px "Instrument Serif"'),
            document.fonts.load('400 16px "Space Grotesk"'),
            document.fonts.load('400 12px "Space Mono"'),
          ]),
          new Promise((res) => setTimeout(res, 1500)),
        ]);
      } catch {
        // Proceed after timeout
      } finally {
        setFontsReady(true);
        setTimeout(() => setLoaderDone(true), 220);
      }
    };

    loadFonts();
  }, []);

  // 2. Intro drop timeline
  useEffect(() => {
    if (!fontsReady) return;
    if (reducedMotion) {
      stage.introProgress = 1;
      stage.born = 1;
      return;
    }

    const introObj = { v: 0 };
    const tl = gsap.timeline();
    tl.to(introObj, {
      v: 1,
      duration: 1.0,
      ease: "power3.out",
      onUpdate: () => {
        stage.introProgress = introObj.v;
      },
      onStart: () => {
        stage.clockVel = 0.45;
      },
    });

    // Intro headline lines
    const introLines = document.querySelectorAll(".intro-reveal");
    if (introLines.length > 0) {
      tl.fromTo(
        introLines,
        { yPercent: 108, opacity: 0 },
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.85,
          stagger: 0.08,
          ease: "power3.out",
        },
        "-=0.4"
      );
    }

    return () => {
      tl.kill();
    };
  }, [fontsReady, reducedMotion]);

  // 3. Lenis + ScrollTrigger + slot measurement + background color update
  useEffect(() => {
    if (!fontsReady) return;

    const updateSlots = () => {
      const slotEls = document.querySelectorAll<HTMLElement>("[data-slot]");
      slotEls.forEach((el) => {
        const name = el.dataset.slot as SlotName;
        if (!name || !(name in stage.slots)) return;
        const rect = el.getBoundingClientRect();
        stage.slots[name] = {
          x: rect.left,
          y: rect.top,
          width: rect.width,
          height: rect.height,
          visible: rect.bottom > 0 && rect.top < window.innerHeight,
        };
      });
    };

    const applyColors = (p: number) => {
      const choiceTintBg =
        stage.selectedChoice !== null
          ? CHOICES[stage.selectedChoice].bgTint
          : null;
      const { bg, fg, mutedFg, borderCol } = getBackgroundAtProgress(
        p,
        choiceTintBg
      );
      const docStyle = document.documentElement.style;
      docStyle.setProperty("--bg", bg);
      docStyle.setProperty("--fg", fg);
      docStyle.setProperty("--muted-fg", mutedFg);
      docStyle.setProperty("--border-col", borderCol);
    };

    updateSlots();
    applyColors(reducedMotion ? 1 : 0);

    if (reducedMotion) {
      updateStageFromScroll(0.96);
      window.addEventListener("resize", updateSlots);
      return () => window.removeEventListener("resize", updateSlots);
    }

    // Lenis inertia (lerp 0.11)
    const lenis = new Lenis({
      lerp: 0.11,
      smoothWheel: true,
    });
    lenisRef.current = lenis;

    lenis.on("scroll", () => {
      ScrollTrigger.update();
      updateSlots();
    });

    const tickerFn = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tickerFn);
    gsap.ticker.lagSmoothing(0);

    // Master ScrollTrigger driving stage.p
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: rootRef.current,
        start: "top top",
        end: "bottom bottom",
        scrub: true,
        onUpdate: (self) => {
          const prevP = stage.p;
          const nextP = self.progress;
          stage.vel = nextP - prevP;
          updateStageFromScroll(nextP);
          applyColors(nextP);
          updateSlots();

          // Halftone transitions at 4->5 (~0.62) and 5->6 (~0.82)
          if (prevP < 0.618 && nextP >= 0.618 && lastHalftoneZoneRef.current !== 1) {
            lastHalftoneZoneRef.current = 1;
            setHalftoneKey((k) => k + 1);
          } else if (prevP < 0.82 && nextP >= 0.82 && lastHalftoneZoneRef.current !== 2) {
            lastHalftoneZoneRef.current = 2;
            setHalftoneKey((k) => k + 1);
          } else if (nextP < 0.55) {
            lastHalftoneZoneRef.current = 0;
          }
        },
      });

      // Pin Chapter 3 + Chapter 4 stretch (3.2 screens)
      const pinEl = document.getElementById("horizon-pin");
      if (pinEl) {
        ScrollTrigger.create({
          trigger: pinEl,
          start: "top top",
          end: "+=220%",
          pin: true,
          scrub: true,
        });
      }

      // Chapter 3 Spaghettify headline by characters
      const spagEl = document.getElementById("spaghettify-headline");
      if (spagEl) {
        const splitChars = new SplitText(spagEl, { type: "chars,words" });
        gsap.to(splitChars.chars, {
          scaleY: 2.4,
          scaleX: 0.5,
          skewX: (i) => ((i % 2 === 0 ? 1 : -1) * 14),
          x: (i, target) => {
            const rect = (target as HTMLElement).getBoundingClientRect();
            const targetX = window.innerWidth * 0.65;
            return (targetX - rect.left) * 0.14;
          },
          y: (i) => Math.sin(i * 0.7) * 18,
          opacity: 0.82,
          ease: "none",
          scrollTrigger: {
            trigger: "#horizon-pin",
            start: "top top",
            end: "+=110%",
            scrub: true,
          },
        });
      }

      // Chapter SplitText line reveals
      const revealEls = document.querySelectorAll<HTMLElement>(".reveal-lines");
      revealEls.forEach((el) => {
        const split = new SplitText(el, { type: "lines" });
        split.lines.forEach((line) => {
          const wrapper = document.createElement("span");
          wrapper.className = "split-mask";
          line.parentNode?.insertBefore(wrapper, line);
          wrapper.appendChild(line);
        });

        gsap.fromTo(
          split.lines,
          { yPercent: 108 },
          {
            yPercent: 0,
            duration: 0.85,
            stagger: 0.09,
            ease: "power3.out",
            scrollTrigger: {
              trigger: el,
              start: "top 86%",
              toggleActions: "play none none reverse",
            },
          }
        );
      });
    }, rootRef);

    window.addEventListener("resize", updateSlots);

    return () => {
      window.removeEventListener("resize", updateSlots);
      gsap.ticker.remove(tickerFn);
      lenis.destroy();
      ctx.revert();
    };
  }, [fontsReady, reducedMotion]);

  // 4. Pointer events on page root (gravity well, 3D clock drag-to-rotate, astronaut hit, click wave)
  useEffect(() => {
    let lastClientX = 0;
    let lastClientY = 0;
    let prevPtrX = 0;
    let prevPtrY = 0;
    let lastBumpAt = 0;
    let pointerTimeout: ReturnType<typeof setTimeout> | null = null;

    const triggerAstronautHit = (dx: number, dy: number, strength = 1) => {
      const hit = stage.astronautHit;
      const mag = Math.hypot(dx, dy) || 1;
      const nx = dx / mag;
      const ny = dy / mag;
      hit.vx += nx * 2.8 * strength;
      hit.vy += ny * 2.8 * strength;
      hit.vz -= 1.2 * strength;
      hit.vrx += (Math.random() - 0.5) * 4.5 * strength;
      hit.vry += nx * 4.2 * strength;
      hit.vrz += -nx * 3.8 * strength;
    };

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = -((e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1);

      const moveDx = nx - prevPtrX;
      const moveDy = ny - prevPtrY;
      prevPtrX = nx;
      prevPtrY = ny;

      stage.pointer.x = nx;
      stage.pointer.y = ny;
      stage.pointer.clientX = e.clientX;
      stage.pointer.clientY = e.clientY;
      stage.pointer.active = true;
      stage.pointer.strength = 1;

      if (pointerTimeout) clearTimeout(pointerTimeout);
      pointerTimeout = setTimeout(() => {
        stage.pointer.strength = 0;
      }, 900);

      // Mouse swipe/bump into the astronaut (no hover tag!)
      const astroDist = Math.hypot(
        nx - stage.astronautCenterNDC.x,
        (ny - stage.astronautCenterNDC.y) *
          (window.innerHeight / Math.max(window.innerWidth, 1))
      );
      const speed = Math.hypot(moveDx, moveDy);
      const now = performance.now();
      if (astroDist < 0.14 && speed > 0.015 && now - lastBumpAt > 180) {
        lastBumpAt = now;
        triggerAstronautHit(moveDx, moveDy, Math.min(1.6, speed * 26));
      }

      if (stage.isDraggingClock) {
        const dx = e.clientX - lastClientX;
        const dy = e.clientY - lastClientY;
        lastClientX = e.clientX;
        lastClientY = e.clientY;

        stage.clockRotY += dx * 0.008;
        stage.clockRotX = Math.max(-0.9, Math.min(0.9, stage.clockRotX + dy * 0.008));
        stage.clockVelY = dx * 0.14;
        stage.clockVelX = dy * 0.14;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      clockAudio.unlock();
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = -((e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1);

      // Click hit on astronaut (no tag shown)
      const astroDist = Math.hypot(
        nx - stage.astronautCenterNDC.x,
        (ny - stage.astronautCenterNDC.y) *
          (window.innerHeight / Math.max(window.innerWidth, 1))
      );
      if (
        astroDist < 0.16 &&
        (e.target as HTMLElement)?.closest("button, a, input") === null
      ) {
        triggerAstronautHit(
          stage.astronautCenterNDC.x - nx || 0.2,
          stage.astronautCenterNDC.y - ny || 0.4,
          1.45
        );
      }

      // Check if near clock center in Act 3 for 3D rotation
      const dist = Math.hypot(
        nx - stage.clockCenterNDC.x,
        (ny - stage.clockCenterNDC.y) *
          (window.innerHeight / Math.max(window.innerWidth, 1))
      );

      if (
        stage.clockVisible > 0.3 &&
        dist < 0.22 &&
        (e.target as HTMLElement)?.closest("button, a, input") === null
      ) {
        stage.isDraggingClock = true;
        lastClientX = e.clientX;
        lastClientY = e.clientY;
        return;
      }

      // Trigger gravitational wave on click
      stage.kick.active = true;
      stage.kick.time = 0;
      stage.kick.x = nx;
      stage.kick.y = ny;
    };

    const onPointerUp = () => {
      if (stage.isDraggingClock) {
        stage.isDraggingClock = false;
      }
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });

    // Mechanical tick-tock interval on the last page (Reserve / 3D clock visible)
    const tickInterval = setInterval(() => {
      if (stage.p >= 0.85 && stage.clockVisible > 0.5 && !document.hidden) {
        clockAudio.playTick();
      }
    }, 1000);

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      clearInterval(tickInterval);
      if (pointerTimeout) clearTimeout(pointerTimeout);
    };
  }, []);

  // 5. Choice selection with 0.7s clip-path circle color flood
  const handleSelectChoice = useCallback(
    (index: number, clientX?: number, clientY?: number) => {
      const choice = CHOICES[index];
      if (!choice) return;

      const xPct =
        clientX !== undefined
          ? (clientX / Math.max(window.innerWidth, 1)) * 100
          : 50;
      const yPct =
        clientY !== undefined
          ? (clientY / Math.max(window.innerHeight, 1)) * 100
          : 50;

      setSelectedChoice(index);
      stage.selectedChoice = index;
      stage.accentHex = choice.tint;
      stage.sunTint = choice.tint;
      document.documentElement.style.setProperty("--accent", choice.tint);

      if (!reducedMotion) {
        setFloodState({ active: true, color: choice.bgTint, x: xPct, y: yPct });
        setTimeout(() => {
          const { bg, fg, mutedFg, borderCol } = getBackgroundAtProgress(
            stage.p,
            choice.bgTint
          );
          document.documentElement.style.setProperty("--bg", bg);
          document.documentElement.style.setProperty("--fg", fg);
          document.documentElement.style.setProperty("--muted-fg", mutedFg);
          document.documentElement.style.setProperty("--border-col", borderCol);
          setFloodState((prev) => ({ ...prev, active: false }));
        }, 700);
      }
    },
    [reducedMotion]
  );

  // 6. Four-quarter SVG ring handlers
  const handleAddQuarter = (labelIndex: number) => {
    const nextIdx = quarters.findIndex((q) => q === null);
    if (nextIdx === -1) return;
    const next = [...quarters];
    next[nextIdx] = QUARTER_COLORS[labelIndex % QUARTER_COLORS.length];
    setQuarters(next);
  };

  const handleRemoveQuarter = (slotIdx: number) => {
    if (quarters[slotIdx] === null) return;
    const next = [...quarters];
    next[slotIdx] = null;
    setQuarters(next);
  };

  const filledCount = quarters.filter(Boolean).length;
  const plannedMinutes = filledCount * 15;

  // 7. Years slider with GSAP count-up
  const handleYearsChange = (nextYears: number) => {
    const clamped = Math.max(1, Math.min(10, nextYears));
    setYears(clamped);

    const targetHours = clamped * 365;
    const targetDays = targetHours / 24;

    if (reducedMotion) {
      setDisplayHours(targetHours);
      setDisplayDays(targetDays.toFixed(1));
      return;
    }

    gsap.to(counterObjRef.current, {
      hours: targetHours,
      days: targetDays,
      duration: 0.55,
      ease: "power3.out",
      onUpdate: () => {
        setDisplayHours(Math.round(counterObjRef.current.hours));
        setDisplayDays(counterObjRef.current.days.toFixed(1));
      },
    });
  };

  // 8. Reserve form submit + card swing
  const handleReserveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setReserved(true);
    stage.clockVel = 0.85;

    if (reserveCardRef.current && !reducedMotion) {
      gsap.fromTo(
        reserveCardRef.current,
        { rotation: -5, transformOrigin: "top center" },
        {
          rotation: 0,
          duration: 1.4,
          ease: "elastic.out(1, 0.35)",
        }
      );
    }
  };

  const jumpTo = (selector: string) => {
    const el = document.querySelector(selector);
    if (!el) return;
    if (lenisRef.current && !reducedMotion) {
      lenisRef.current.scrollTo(el as HTMLElement);
    } else {
      el.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
    }
  };

  const activeChoiceIdx = hoveredChoice ?? selectedChoice ?? 0;

  return (
    <div ref={rootRef} className="relative min-h-screen w-full overflow-x-clip">
      {/* Winding the clock loader */}
      {!loaderDone && (
        <div
          aria-live="polite"
          className={`fixed inset-0 z-50 flex items-center justify-center bg-[#050506] text-[#F2F2EE] transition-opacity duration-300 ${
            fontsReady ? "opacity-0 pointer-events-none" : "opacity-100"
          }`}
        >
          <span className="mono-label text-[#FFFFFF]">Winding the clock…</span>
        </div>
      )}

      {/* Fixed WebGL Scene or No-WebGL / Reduced-Motion Fallback */}
      {webglOk && !reducedMotion ? (
        <SceneCanvas
          fontsReady={fontsReady}
          onSelectChoice={handleSelectChoice}
        />
      ) : (
        <NoWebGLFallback isReducedMotion={reducedMotion} />
      )}

      {/* Halftone transition overlay */}
      <HalftoneOverlay triggerKey={halftoneKey} />

      {/* Color flood overlay for choice clicks */}
      {floodState.active && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-20 pointer-events-none"
          style={{
            backgroundColor: floodState.color,
            animation: "floodCircle 0.7s cubic-bezier(0.16, 1, 0.3, 1) forwards",
            clipPath: `circle(150% at ${floodState.x}% ${floodState.y}%)`,
          }}
        />
      )}

      <Navigation onJumpTo={jumpTo} />
      <CustomCursor />

      {/* Interactive ScrollTrigger orbital flow rail */}
      <aside
        aria-label="Chapter flow"
        className="fixed left-5 top-1/2 -translate-y-1/2 z-30 hidden xl:flex flex-col items-center gap-3"
      >
        {[
          { id: "#opening", label: "00 · Orbit" },
          { id: "#squeeze", label: "01 · Squeeze" },
          { id: "#horizon-pin", label: "02 · Horizon" },
          { id: "#choices", label: "04 · Planets" },
          { id: "#fill-hour", label: "05 · Ring" },
          { id: "#reserve", label: "06 · Reserve" },
        ].map((node) => (
          <button
            key={node.id}
            type="button"
            onClick={() => jumpTo(node.id)}
            title={node.label}
            className="group flex items-center gap-2 cursor-pointer"
          >
            <span className="w-2.5 h-2.5 rounded-full border border-[#F2F2EE]/70 bg-transparent group-hover:bg-[#FFFFFF] group-hover:scale-125 transition-transform" />
          </button>
        ))}
      </aside>

      <main id="main-content" className="relative z-10">
        {/* CHAPTER 1: OPENING (0 - 14.6%) — compact bottom-left so Sun & planets stay clear */}
        <section
          id="opening"
          className="min-h-[115vh] max-w-[1560px] mx-auto px-5 md:px-10 pt-24 pb-16 flex items-end"
        >
          <div className="w-full grid grid-cols-1 lg:grid-cols-[440px_1fr] gap-8 items-end">
            <div
              data-slot="clock"
              aria-hidden="true"
              className="lg:order-2 h-[42svh] lg:h-[68vh] w-full pointer-events-none"
            />

            <div className="lg:order-1 max-w-[460px] drop-shadow-[0_2px_18px_rgba(5,5,10,0.92)]">
              <p className="mono-label mb-4 intro-reveal inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#5E4BFF]/70 bg-[#0D0B1A]/60 text-[#F4F2FA]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#FF4D8D]" aria-hidden="true" />
                Horizon Labs · Scroll to bend time
              </p>
              <h1
                className="headline-display mb-4 intro-reveal"
                style={{ fontSize: "var(--text-gr-4)" }}
              >
                24 hours. <em>Today,</em> 25.
              </h1>
              <p
                className="intro-reveal mb-6 max-w-[40ch] leading-relaxed text-sm sm:text-base"
                style={{ color: "var(--muted-fg)" }}
              >
                Dr. Navya Veil spent twelve years studying the edge of a black
                hole. Time runs slow there. Horizon Labs says you can claim one
                hour of it.
              </p>
              <div className="intro-reveal">
                <button
                  type="button"
                  onClick={() => jumpTo("#discovery")}
                  onMouseEnter={() => {
                    stage.hoverKind = "button";
                  }}
                  onMouseLeave={() => {
                    stage.hoverKind = "default";
                  }}
                  className="btn-pill btn-pill-accent !h-[48px] !px-6 text-sm"
                >
                  <span>Claim your hour</span>
                  <ArrowDown className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* THE DISCOVERY — scientist, company, one-line claim */}
        <section
          id="discovery"
          className="min-h-[70vh] max-w-[1560px] mx-auto px-5 md:px-10 py-16 flex items-center"
        >
          <div className="max-w-[440px] drop-shadow-[0_2px_18px_rgba(5,5,10,0.92)]">
            <p className="mono-label mb-4 inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#5E4BFF]/60 bg-[#0D0B1A]/60 text-[#8E7BFF]">
              00 / The discovery
            </p>
            <h2
              className="headline-display reveal-lines mb-4"
              style={{ fontSize: "var(--text-gr-3)" }}
            >
              Stretched time, <em>harvested.</em>
            </h2>
            <p
              className="reveal-lines leading-relaxed max-w-[38ch] text-sm sm:text-base"
              style={{ color: "var(--muted-fg)" }}
            >
              At Horizon Labs, Dr. Navya Veil proved an hour near a black hole
              lasts longer than anywhere else—and built a way to hand it back.
            </p>
          </div>
        </section>

        {/* CHAPTER 2: THE SQUEEZE (14.6% - 38.2%) — left side so Black Hole on right stays clear */}
        <section
          id="squeeze"
          className="min-h-[145vh] max-w-[1560px] mx-auto px-5 md:px-10 py-24 flex items-center"
        >
          <div className="w-full grid grid-cols-1 lg:grid-cols-[420px_1fr] gap-8 items-center">
            <div className="max-w-[420px] drop-shadow-[0_2px_18px_rgba(5,5,10,0.92)]">
              <p className="mono-label mb-4 inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#5E4BFF]/60 bg-[#0D0B1A]/60 text-[#FF6B9D]">
                01 / The squeeze
              </p>
              <h2
                className="headline-display reveal-lines mb-4"
                style={{ fontSize: "var(--text-gr-3)" }}
              >
                The day gets <em>swallowed</em> before it&apos;s yours.
              </h2>
              <p
                className="reveal-lines leading-relaxed max-w-[34ch] text-sm sm:text-base"
                style={{ color: "var(--muted-fg)" }}
              >
                Twenty-four marks pulled inward until only the horizon remains.
              </p>
            </div>
            <div
              data-slot="hole"
              aria-hidden="true"
              className="h-[44svh] lg:h-[75vh] w-full pointer-events-none"
            />
          </div>
        </section>

        {/* CHAPTER 3 + 4: HOW IT WORKS (THE HORIZON) & WHY YOU SHOULD CARE (THE 25TH HOUR) */}
        <section
          id="horizon-pin"
          className="min-h-screen max-w-[1560px] mx-auto px-5 md:px-10 py-20 flex flex-col justify-center"
        >
          <div className="w-full grid grid-cols-1 lg:grid-cols-[440px_1fr] gap-8 items-center">
            <div
              data-slot="hole"
              aria-hidden="true"
              className="lg:order-2 h-[44svh] lg:h-[72vh] w-full pointer-events-none"
            />

            <div className="lg:order-1 space-y-12 max-w-[440px] drop-shadow-[0_2px_18px_rgba(5,5,10,0.92)]">
              {/* Chapter 3: How it works */}
              <div id="horizon">
                <p className="mono-label mb-3 inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#5E4BFF]/60 bg-[#0D0B1A]/60 text-[#8E7BFF]">
                  02 / How it works
                </p>
                <h2
                  id="spaghettify-headline"
                  className="headline-display mb-3"
                  style={{ fontSize: "var(--text-gr-3)" }}
                >
                  Time slows at the <em>edge.</em>
                </h2>
                <p
                  className="leading-relaxed max-w-[34ch] text-sm sm:text-base"
                  style={{ color: "var(--muted-fg)" }}
                >
                  At the black hole&apos;s horizon, clock hands nearly halt—and
                  one stretched hour is released.
                </p>
              </div>

              {/* Chapter 4: The 25th hour / Why you should care */}
              <div id="twenty-fifth">
                <p className="mono-label mb-3 inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#FF4D8D]/60 bg-[#0D0B1A]/60 text-[#FF6B9D]">
                  03 / Why you should care
                </p>
                <h2
                  className="headline-display reveal-lines mb-3"
                  style={{ fontSize: "var(--text-gr-3)" }}
                >
                  One hour breaks <em>free.</em>
                </h2>
                <p
                  className="reveal-lines leading-relaxed max-w-[34ch] text-sm sm:text-base"
                  style={{ color: "var(--muted-fg)" }}
                >
                  365 hours a year, more than fifteen full days returned to you.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* CHAPTER 5: WHAT WOULD YOU DO? — left side so orbiting planets on right stay clear */}
        <section
          id="choices"
          className="min-h-[115vh] max-w-[1560px] mx-auto px-5 md:px-10 py-24 flex items-center"
        >
          <div className="w-full grid grid-cols-1 lg:grid-cols-[480px_1fr] gap-8 items-center">
            <div className="max-w-[480px] w-full drop-shadow-[0_2px_18px_rgba(5,5,10,0.92)]">
              <p className="mono-label mb-3 opacity-75">
                04 / Spend it
              </p>
              <h2
                className="headline-display reveal-lines mb-6"
                style={{ fontSize: "var(--text-gr-3)" }}
              >
                How would you <em>spend</em> it?
              </h2>

              <div
                className="flex lg:flex-wrap gap-2.5 overflow-x-auto pb-3 lg:pb-0 mb-6"
                role="group"
                aria-label="Ways to spend your 25th hour"
              >
                {CHOICES.map((choice, idx) => {
                  const isActive = selectedChoice === idx;
                  return (
                    <button
                      key={choice.id}
                      type="button"
                      onClick={(e) =>
                        handleSelectChoice(idx, e.clientX, e.clientY)
                      }
                      onMouseEnter={() => {
                        setHoveredChoice(idx);
                        stage.hoveredChoice = idx;
                        stage.hoverKind = "button";
                      }}
                      onMouseLeave={() => {
                        setHoveredChoice(null);
                        stage.hoveredChoice = null;
                        stage.hoverKind = "default";
                      }}
                      aria-pressed={isActive}
                      className="shrink-0 px-4 h-[42px] rounded-full border-2 font-medium text-xs sm:text-sm transition-transform duration-150 cursor-pointer flex items-center gap-2"
                      style={{
                        borderColor: "var(--border-col)",
                        backgroundColor: isActive ? choice.tint : "rgba(13,11,26,0.72)",
                        color: isActive ? "#070612" : "var(--fg)",
                        boxShadow: isActive
                          ? "3px 3px 0 0 #FF4D8D"
                          : "none",
                      }}
                    >
                      <span
                        className="w-2 h-2 rounded-full border border-[#14171C]/30"
                        style={{ backgroundColor: choice.tint }}
                        aria-hidden="true"
                      />
                      <span>{choice.label}</span>
                    </button>
                  );
                })}
              </div>

              <div
                id="ex"
                className="pl-4 py-1 border-l-2 transition-colors duration-200"
                style={{
                  borderColor:
                    CHOICES[activeChoiceIdx]?.tint ?? "var(--accent)",
                }}
              >
                <p
                  className="font-serif italic"
                  style={{ fontSize: "var(--text-gr-2)" }}
                >
                  &ldquo;{CHOICES[activeChoiceIdx]?.example}&rdquo;
                </p>
              </div>
            </div>

            <div
              data-slot="orbit"
              aria-hidden="true"
              className="hidden lg:block h-[65vh] w-full pointer-events-none"
            />
          </div>
        </section>

        {/* CHAPTER 6: FILL YOUR HOUR — left side, compact */}
        <section
          id="fill-hour"
          className="min-h-[110vh] max-w-[1560px] mx-auto px-5 md:px-10 py-24 flex items-center"
        >
          <div className="w-full grid grid-cols-1 lg:grid-cols-[480px_1fr] gap-10 items-center">
            <div className="max-w-[480px] space-y-8 drop-shadow-[0_2px_18px_rgba(5,5,10,0.92)]">
              <div>
                <p className="mono-label mb-3 opacity-75">05 / Fill your hour</p>
                <h2
                  className="headline-display reveal-lines mb-3"
                  style={{ fontSize: "var(--text-gr-3)" }}
                >
                  Four quarters make it <em>whole.</em>
                </h2>
                <p className="mono-label" aria-live="polite">
                  {filledCount === 4
                    ? "Your hour is full."
                    : `${plannedMinutes} of 60 minutes planned.`}
                </p>
              </div>

              {/* SVG 4-quarter ring + 4 buttons */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-8">
                <svg
                  width="180"
                  height="180"
                  viewBox="0 0 180 180"
                  role="group"
                  aria-label="60-minute hour ring divided into four 15-minute quarters"
                  className="shrink-0"
                >
                  {[0, 1, 2, 3].map((qIdx) => {
                    const startAngle = (qIdx * 90 - 90) * (Math.PI / 180);
                    const endAngle = ((qIdx + 1) * 90 - 90 - 6) * (Math.PI / 180);
                    const r = 72;
                    const cx = 90;
                    const cy = 90;
                    const x1 = cx + r * Math.cos(startAngle);
                    const y1 = cy + r * Math.sin(startAngle);
                    const x2 = cx + r * Math.cos(endAngle);
                    const y2 = cy + r * Math.sin(endAngle);
                    const filled = quarters[qIdx];

                    return (
                      <path
                        key={qIdx}
                        d={`M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`}
                        fill="none"
                        stroke={filled ?? "currentColor"}
                        strokeOpacity={filled ? 1 : 0.18}
                        strokeWidth="20"
                        strokeLinecap="round"
                        tabIndex={0}
                        role="button"
                        aria-label={
                          filled
                            ? `Remove quarter ${qIdx + 1}`
                            : `Empty quarter ${qIdx + 1}`
                        }
                        onClick={() => handleRemoveQuarter(qIdx)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleRemoveQuarter(qIdx);
                          }
                        }}
                        className="cursor-pointer transition-opacity hover:opacity-80"
                      />
                    );
                  })}
                  <text
                    x="90"
                    y="95"
                    textAnchor="middle"
                    fill="currentColor"
                    className="font-mono text-sm"
                  >
                    {plannedMinutes}m
                  </text>
                </svg>

                <div className="grid grid-cols-2 gap-3 w-full sm:w-auto">
                  {QUARTER_LABELS.map((label, idx) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => handleAddQuarter(idx)}
                      disabled={filledCount >= 4}
                      className="btn-pill !h-[46px] !px-5 text-sm disabled:opacity-40"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>15m {label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Years counter (1-10) */}
              <div className="pt-6 border-t border-[var(--border-col)]/20 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <label htmlFor="years-slider" className="mono-label">
                    Horizon span: {years} {years === 1 ? "year" : "years"}
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Decrease years"
                      onClick={() => handleYearsChange(years - 1)}
                      className="w-8 h-8 rounded-full border border-[var(--border-col)] flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label="Increase years"
                      onClick={() => handleYearsChange(years + 1)}
                      className="w-8 h-8 rounded-full border border-[var(--border-col)] flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <input
                  id="years-slider"
                  type="range"
                  min={1}
                  max={10}
                  value={years}
                  onChange={(e) => handleYearsChange(Number(e.target.value))}
                  className="w-full accent-[var(--accent)] cursor-pointer"
                />
                <p
                  className="font-serif"
                  style={{ fontSize: "var(--text-gr-3)" }}
                >
                  {displayHours.toLocaleString()} hours gained &rarr;{" "}
                  <em>{displayDays} full days</em>
                </p>
              </div>
            </div>

            <div
              data-slot="pack"
              aria-hidden="true"
              className="h-[46svh] lg:h-[68vh] w-full pointer-events-none"
            />
          </div>
        </section>

        {/* CHAPTER 7: RESERVE (93% - 100%) */}
        <section
          id="reserve"
          className="min-h-screen max-w-[1560px] mx-auto px-5 md:px-10 pt-24 pb-14 flex flex-col justify-between"
        >
          <div className="w-full flex flex-col items-center">
            <div className="flex items-center gap-4 mb-3">
              <p className="mono-label opacity-75">06 / Reserve</p>
              <button
                type="button"
                onClick={() => {
                  clockAudio.unlock();
                  const next = !soundMuted;
                  setSoundMuted(next);
                  clockAudio.setMuted(next);
                  if (!next) clockAudio.playTick();
                }}
                aria-label={soundMuted ? "Unmute clock tick sound" : "Mute clock tick sound"}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#5E4BFF] bg-[#0D0B1A] text-[#F4F2FA] mono-label cursor-pointer hover:border-[#FF4D8D]"
              >
                {soundMuted ? (
                  <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-[#FF4D8D]" aria-hidden="true" />
                )}
                <span>{soundMuted ? "Tick muted" : "Tick sound"}</span>
              </button>
            </div>
            <div
              data-slot="finish"
              aria-hidden="true"
              className="h-[46svh] lg:h-[52vh] w-full max-w-[520px] pointer-events-none"
            />

            {/* Reserve card */}
            <div
              ref={reserveCardRef}
              className="relative w-full max-w-[440px] rounded-2xl border-[3px] border-[#F4F2FA] bg-[#0D0B1A] text-[#F4F2FA] p-6 sm:p-8 shadow-[6px_6px_0_0_#5E4BFF]"
            >
              {reserved ? (
                <div className="flex items-center gap-3 py-4">
                  <span className="w-9 h-9 rounded-full bg-[#FF4D8D] text-[#070612] border-2 border-[#F4F2FA] flex items-center justify-center shrink-0">
                    <Check className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-serif text-2xl">Your hour is reserved.</p>
                    <p className="text-sm opacity-70">
                      We will notify you when gravity bends.
                    </p>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleReserveSubmit} className="space-y-4">
                  <h2 className="headline-display text-3xl">
                    Claim your <em>25th</em> hour.
                  </h2>
                  <div>
                    <label htmlFor="reserve-email" className="mono-label block mb-2">
                      Email address
                    </label>
                    <input
                      id="reserve-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="w-full h-12 px-4 rounded-xl border-2 border-[#5E4BFF] bg-[#05050A] text-[#F4F2FA] placeholder:text-[#F4F2FA]/40"
                    />
                  </div>
                  <button
                    type="submit"
                    className="btn-pill btn-pill-accent w-full"
                  >
                    Reserve my hour
                  </button>
                </form>
              )}
            </div>
          </div>

          <footer className="mt-16 pt-8 border-t border-[var(--border-col)]/25 space-y-4 text-center">
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 mono-label text-[#F4F2FA]">
              <span>Team: we will win</span>
              <span className="text-[#FF4D8D]">ID: 018</span>
              <span>Leader: Mohammed Shahad</span>
              <span>Member: Navya</span>
            </div>
            <p className="mono-label opacity-70">
              The 25th Hour by Horizon Labs is a fictional service, made for a
              design competition.
            </p>
          </footer>
        </section>
      </main>

      <style jsx global>{`
        @keyframes floodCircle {
          from {
            clip-path: circle(0% at ${floodState.x}% ${floodState.y}%);
          }
          to {
            clip-path: circle(150% at ${floodState.x}% ${floodState.y}%);
          }
        }
      `}</style>
    </div>
  );
}
