export const COLORS = {
  paper: "#EFF2E8",
  stone: "#1A2014",
  dusk: "#6B7F46",
  void: "#060705",
  brass: "#9AA87C",
  ember: "#9CE000",
  whiteHot: "#F4FFD6",
  aurum: "#B8F200",
  ink: "#0B0D09",
  duskGold: "#A8DF1A",
} as const;

export const HOUR_NAMES = [
  "Sleep",
  "Sleep",
  "Sleep",
  "Sleep",
  "Sleep",
  "Sleep",
  "Morning rush",
  "Morning rush",
  "Commute",
  "Work",
  "Work",
  "Work",
  "Lunch at desk",
  "Work",
  "Work",
  "Work",
  "Commute",
  "Chores",
  "Dinner",
  "Chores",
  "Screens",
  "Screens",
  "Doomscrolling",
  "Doomscrolling",
] as const;

export interface ChoiceItem {
  id: string;
  label: string;
  example: string;
  tint: string;
  bgTint: string;
}

export const CHOICES: ChoiceItem[] = [
  {
    id: "call",
    label: "Call someone you miss",
    example: "Ten minutes, no agenda.",
    tint: "#B8F200",
    bgTint: "#161E0B",
  },
  {
    id: "learn",
    label: "Learn something",
    example: "One chapter of the book you keep buying.",
    tint: "#D4FF33",
    bgTint: "#19210D",
  },
  {
    id: "move",
    label: "Move your body",
    example: "A walk with no destination.",
    tint: "#8CE038",
    bgTint: "#121C0D",
  },
  {
    id: "create",
    label: "Create",
    example: "Draw badly, on purpose.",
    tint: "#EFF2E8",
    bgTint: "#181B14",
  },
  {
    id: "rest",
    label: "Rest",
    example: "Nothing, on purpose. No screen in reach.",
    tint: "#9EB86E",
    bgTint: "#141910",
  },
];

export type SlotName = "clock" | "hole" | "orbit" | "pack" | "finish";

export interface SlotRect {
  x: number;
  y: number;
  width: number;
  height: number;
  visible: boolean;
}

export interface StageState {
  p: number; // smoothed scroll progress 0-1
  rawP: number;
  vel: number;
  diffuse: number; // 0-1 particle diffusion triggered by scroll, slowly regenerating
  hole: number; // 0-1 black hole size
  watchMorph: number; // 0 = watch intact, 1 = transformed into black hole
  time: number; // 0.04-1 dilated clock rate
  born: number; // 0-1: the 25th hour
  jet: number; // 0-1: polar jet intensity
  pointer: {
    x: number; // NDC -1..1
    y: number; // NDC -1..1
    clientX: number;
    clientY: number;
    active: boolean;
    strength: number;
  };
  kick: {
    active: boolean;
    time: number;
    x: number; // NDC
    y: number; // NDC
  };
  clockAngle: number;
  clockVel: number;
  isDraggingClock: boolean;
  holeTilt: number;
  holeTiltVel: number;
  isDraggingHole: boolean;
  clockCenterNDC: { x: number; y: number };
  introProgress: number; // 0-1 intro drop
  introSwing: number;
  selectedChoice: number | null;
  hoveredChoice: number | null;
  accentHex: string;
  sunTint: string;
  halftone: number; // 0-1 overlay progress
  hoverLabel: string;
  hoverKind: "default" | "button" | "clock" | "mark" | "gold";
  reducedMotion: boolean;
  webglSupported: boolean;
  isPhone: boolean;
  slots: Record<SlotName, SlotRect>;
  scrollClockTime: number;
}

const emptyRect = (): SlotRect => ({
  x: 0,
  y: 0,
  width: 0,
  height: 0,
  visible: false,
});

export const stage: StageState = {
  p: 0,
  rawP: 0,
  vel: 0,
  diffuse: 0,
  hole: 0,
  watchMorph: 0,
  time: 1,
  born: 0,
  jet: 0,
  pointer: {
    x: 0,
    y: 0,
    clientX: -100,
    clientY: -100,
    active: false,
    strength: 0,
  },
  kick: {
    active: false,
    time: 0,
    x: 0,
    y: 0,
  },
  clockAngle: 0,
  clockVel: 0,
  isDraggingClock: false,
  holeTilt: -0.32,
  holeTiltVel: 0,
  isDraggingHole: false,
  clockCenterNDC: { x: 0.25, y: 0 },
  introProgress: 0,
  introSwing: 0,
  selectedChoice: null,
  hoveredChoice: null,
  accentHex: COLORS.aurum,
  sunTint: COLORS.aurum,
  halftone: 0,
  hoverLabel: "",
  hoverKind: "default",
  reducedMotion: false,
  webglSupported: true,
  isPhone: false,
  slots: {
    clock: emptyRect(),
    hole: emptyRect(),
    orbit: emptyRect(),
    pack: emptyRect(),
    finish: emptyRect(),
  },
  scrollClockTime: 0,
};

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function lerpColor(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const clamped = Math.max(0, Math.min(1, t));
  return rgbToHex(
    ar + (br - ar) * clamped,
    ag + (bg - ag) * clamped,
    ab + (bb - ab) * clamped
  );
}

export function getRelativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Obsidian + Acid-Lime brutalist editorial scroll gradient:
 * Deep Void (#060705) -> Olive-Charcoal (#1A2014) -> Void (#060705) -> Acid-Dusk (#B8F200 / #273311) -> Bone/Obsidian
 */
export function getBackgroundAtProgress(
  p: number,
  choiceTintBg: string | null = null
): { bg: string; fg: string; isDark: boolean; mutedFg: string; borderCol: string } {
  let bg: string = COLORS.void;
  if (p < 0.14) {
    bg = lerpColor(COLORS.void, COLORS.stone, p / 0.14);
  } else if (p < 0.32) {
    bg = lerpColor(COLORS.stone, COLORS.void, (p - 0.14) / 0.18);
  } else if (p < 0.56) {
    bg = COLORS.void;
  } else if (p < 0.7) {
    const t = (p - 0.56) / 0.14;
    bg = lerpColor(COLORS.void, "#232F10", t);
  } else if (p < 0.85) {
    const target = choiceTintBg ?? "#171E0E";
    bg = lerpColor("#232F10", target, (p - 0.7) / 0.15);
  } else {
    const from = choiceTintBg ?? "#171E0E";
    bg = lerpColor(from, COLORS.void, (p - 0.85) / 0.15);
  }

  const lum = getRelativeLuminance(bg);
  const isDark = lum < 0.35;
  const fg = isDark ? COLORS.paper : COLORS.ink;
  const mutedFg = isDark
    ? "rgba(239, 242, 232, 0.72)"
    : "rgba(11, 13, 9, 0.72)";
  const borderCol = isDark ? COLORS.aurum : COLORS.ink;

  return { bg, fg, isDark, mutedFg, borderCol };
}

/**
 * Dilate cubic-bezier(0.7, 0, 0.3, 1) approximation for smooth time dilation curves
 */
export function easeDilate(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5
    ? 4 * x * x * x
    : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOut(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - x, 3);
}

export function easeBackOut(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  const c1 = 1.5;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export function updateStageFromScroll(p: number) {
  stage.p = p;

  // Smooth transformation between watch and black hole:
  // 0..0.12: watch intact (hole = 0, watchMorph = 0)
  // 0.12..0.46: smooth morph from watch -> black hole (hole 0 -> 1, watchMorph 0 -> 1)
  // 0.46..0.618: full black hole (hole = 1, watchMorph = 1)
  // 0.618..0.72: black hole smoothly collapses back into watch with 25th mark (hole 1 -> 0, watchMorph 1 -> 0)
  if (p < 0.12) {
    stage.hole = 0;
    stage.watchMorph = 0;
  } else if (p < 0.382) {
    const t = easeDilate((p - 0.12) / (0.382 - 0.12));
    stage.hole = t * 0.68;
    stage.watchMorph = t * 0.82;
  } else if (p < 0.48) {
    const t = easeOut((p - 0.382) / (0.48 - 0.382));
    stage.hole = 0.68 + t * 0.32;
    stage.watchMorph = 0.82 + t * 0.18;
  } else if (p < 0.618) {
    stage.hole = 1.0;
    stage.watchMorph = 1.0;
  } else if (p < 0.72) {
    const collapseT = easeDilate((p - 0.618) / (0.72 - 0.618));
    stage.hole = Math.max(0, 1 - collapseT);
    stage.watchMorph = Math.max(0, 1 - collapseT);
  } else {
    stage.hole = 0;
    stage.watchMorph = 0;
  }

  // Time dilation: 1 at start -> 0.04 at horizon (0.382..0.618) -> 1 after born
  if (p < 0.146) {
    stage.time = 1;
  } else if (p < 0.382) {
    const t = easeDilate((p - 0.146) / (0.382 - 0.146));
    stage.time = 1 - t * 0.96;
  } else if (p < 0.618) {
    stage.time = 0.04;
  } else if (p < 0.72) {
    const t = easeOut((p - 0.618) / (0.72 - 0.618));
    stage.time = 0.04 + t * 0.96;
  } else {
    stage.time = 1;
  }

  // Born (25th hour): 0 until 0.56, ramps to 1 at 0.618..0.66
  if (p < 0.56) {
    stage.born = 0;
  } else if (p < 0.66) {
    stage.born = Math.min(1, (p - 0.56) / (0.66 - 0.56));
  } else {
    stage.born = 1;
  }

  // Polar jet: fires right around p = 0.618..0.69
  if (p >= 0.61 && p <= 0.69) {
    const mid = (p - 0.61) / 0.08;
    stage.jet = Math.sin(mid * Math.PI);
  } else {
    stage.jet = 0;
  }
}

export function getChapterInfo(p: number): {
  index: number;
  label: string;
  hourDisplay: string;
} {
  if (p < 0.146) {
    const hr = (p / 0.146) * 6;
    return {
      index: 0,
      label: "Overview",
      hourDisplay: hr.toFixed(1),
    };
  } else if (p < 0.382) {
    const hr = 6 + ((p - 0.146) / (0.382 - 0.146)) * 12;
    return {
      index: 1,
      label: "The squeeze",
      hourDisplay: hr.toFixed(1),
    };
  } else if (p < 0.5) {
    const hr = 18 + ((p - 0.382) / (0.5 - 0.382)) * 5.9;
    return {
      index: 2,
      label: "The horizon",
      hourDisplay: hr.toFixed(1),
    };
  } else if (p < 0.7) {
    const hr = 23.9 + ((p - 0.5) / (0.7 - 0.5)) * 1.1;
    return {
      index: 3,
      label: "The 25th hour",
      hourDisplay: Math.min(25, hr).toFixed(1),
    };
  } else if (p < 0.82) {
    return {
      index: 4,
      label: "What would you do",
      hourDisplay: "25.0",
    };
  } else if (p < 0.93) {
    return {
      index: 5,
      label: "Fill your hour",
      hourDisplay: "25.0",
    };
  }
  return {
    index: 6,
    label: "Reserve",
    hourDisplay: "25.0",
  };
}
