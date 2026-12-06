export const COLORS = {
  paper: "#F4F2FA",
  stone: "#121024",
  dusk: "#4F46FF",
  void: "#05050A",
  brass: "#8E7BFF",
  ember: "#FF4D8D",
  whiteHot: "#FFF2F8",
  aurum: "#5E4BFF",
  ink: "#070612",
  duskGold: "#1D1638",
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
    tint: "#5E4BFF",
    bgTint: "#100D24",
  },
  {
    id: "learn",
    label: "Learn something",
    example: "One chapter of the book you keep buying.",
    tint: "#FF4D8D",
    bgTint: "#1D0C1D",
  },
  {
    id: "move",
    label: "Move your body",
    example: "A walk with no destination.",
    tint: "#8E7BFF",
    bgTint: "#131029",
  },
  {
    id: "create",
    label: "Create",
    example: "Draw badly, on purpose.",
    tint: "#FF7AB0",
    bgTint: "#1C0F24",
  },
  {
    id: "rest",
    label: "Rest",
    example: "Nothing, on purpose. No screen in reach.",
    tint: "#F4F2FA",
    bgTint: "#0D0B1A",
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
  clockRotX: number;
  clockRotY: number;
  clockVelX: number;
  clockVelY: number;
  isDraggingClock: boolean;
  clockVisible: number; // 0 in Act 1-2, smoothly 0->1 in Act 3
  sunCollapse: number;  // 0 = bright Sun, 1 = collapsed into Black Hole
  clockCenterNDC: { x: number; y: number };
  astronautCenterNDC: { x: number; y: number };
  astronautHit: {
    ox: number;
    oy: number;
    oz: number;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    ry: number;
    rz: number;
    vrx: number;
    vry: number;
    vrz: number;
  };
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
  clockRotX: 0.15,
  clockRotY: -0.22,
  clockVelX: 0,
  clockVelY: 0,
  isDraggingClock: false,
  clockVisible: 0,
  sunCollapse: 0,
  clockCenterNDC: { x: -0.45, y: 0 },
  astronautCenterNDC: { x: -0.5, y: -0.3 },
  astronautHit: {
    ox: 0,
    oy: 0,
    oz: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    vrx: 0,
    vry: 0,
    vrz: 0,
  },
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
 * Monochrome Cosmic-Noir scroll background:
 * Deep Void (#050506) -> Graphite (#16171A) -> Void (#050506) -> Slate Glow (#25272C) -> Void (#050506)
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
    bg = lerpColor(COLORS.void, COLORS.duskGold, t);
  } else if (p < 0.85) {
    const target = choiceTintBg ?? COLORS.stone;
    bg = lerpColor(COLORS.duskGold, target, (p - 0.7) / 0.15);
  } else {
    const from = choiceTintBg ?? COLORS.stone;
    bg = lerpColor(from, COLORS.void, (p - 0.85) / 0.15);
  }

  const lum = getRelativeLuminance(bg);
  const isDark = lum < 0.35;
  const fg = isDark ? COLORS.paper : COLORS.ink;
  const mutedFg = isDark
    ? "rgba(244, 242, 250, 0.76)"
    : "rgba(7, 6, 18, 0.74)";
  const borderCol = isDark ? "#5E4BFF" : COLORS.ink;

  return { bg, fg, isDark, mutedFg, borderCol };
}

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

  // Act 1 (0..0.28): Sun on left, planets lined to right
  // Act 2 (0.28..0.64): Sun collapses into tilted Black Hole
  // Act 3 (0.64..1.00): Black Hole collapses into the 3D rotatable Clock
  if (p < 0.28) {
    stage.sunCollapse = 0;
    stage.hole = 0;
    stage.watchMorph = 1;
    stage.clockVisible = 0;
  } else if (p < 0.44) {
    const t = easeDilate((p - 0.28) / (0.44 - 0.28));
    stage.sunCollapse = t;
    stage.hole = t;
    stage.watchMorph = 1;
    stage.clockVisible = 0;
  } else if (p < 0.64) {
    stage.sunCollapse = 1;
    stage.hole = 1;
    stage.watchMorph = 1;
    stage.clockVisible = 0;
  } else if (p < 0.72) {
    const t = easeDilate((p - 0.64) / (0.72 - 0.64));
    stage.sunCollapse = 1;
    stage.hole = Math.max(0, 1 - t);
    stage.watchMorph = 1;
    stage.clockVisible = 0;
  } else if (p < 0.83) {
    // Chapter 5: Satellite unfolds its wings cleanly without overlapping the clock
    stage.sunCollapse = 1;
    stage.hole = 0;
    stage.watchMorph = 1;
    stage.clockVisible = 0;
  } else if (p < 0.90) {
    const t = easeOut((p - 0.83) / (0.90 - 0.83));
    stage.sunCollapse = 1;
    stage.hole = 0;
    stage.watchMorph = 1 - t;
    stage.clockVisible = t;
  } else {
    stage.sunCollapse = 1;
    stage.hole = 0;
    stage.watchMorph = 0;
    stage.clockVisible = 1;
  }

  if (p < 0.28) {
    stage.time = 1;
  } else if (p < 0.44) {
    const t = easeDilate((p - 0.28) / (0.44 - 0.28));
    stage.time = 1 - t * 0.96;
  } else if (p < 0.64) {
    stage.time = 0.04;
  } else if (p < 0.76) {
    const t = easeOut((p - 0.64) / (0.76 - 0.64));
    stage.time = 0.04 + t * 0.96;
  } else {
    stage.time = 1;
  }

  if (p < 0.56) {
    stage.born = 0;
  } else if (p < 0.68) {
    stage.born = Math.min(1, (p - 0.56) / (0.68 - 0.56));
  } else {
    stage.born = 1;
  }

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
