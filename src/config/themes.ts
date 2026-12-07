/**
 * COLOUR THEMES. Each theme sets the ACCENT colour (glow, buttons, active page, logo, chart line).
 * Green = up and red = down never change, so meaning stays the same in every theme.
 * Add a theme by copying one block. Steps run light (200) → dark (900).
 */
export type AccentScale = Record<"200" | "300" | "400" | "500" | "600" | "700" | "800" | "900", string>;

export const THEMES: { id: string; label: string; scale: AccentScale }[] = [
  {
    id: "wine",
    label: "Wine",
    scale: { "200": "#f4cfd6", "300": "#eba7b4", "400": "#d0707f", "500": "#5c1123", "600": "#480d1c", "700": "#360a15", "800": "#26070f", "900": "#190409" },
  },
  {
    id: "emerald",
    label: "Emerald",
    // Deeper, purer green than the teal used for "up", so the two stay distinguishable.
    scale: { "200": "#c6f6dc", "300": "#86efac", "400": "#3fd37c", "500": "#0f5a35", "600": "#0b482a", "700": "#083720", "800": "#052716", "900": "#03180e" },
  },
  {
    id: "ocean",
    label: "Ocean",
    scale: { "200": "#cfe3fb", "300": "#9cc6f5", "400": "#5a9be6", "500": "#1d4f91", "600": "#173f75", "700": "#11305a", "800": "#0b2140", "900": "#061327" },
  },
  {
    id: "violet",
    label: "Violet",
    scale: { "200": "#e4d7fb", "300": "#c6aef5", "400": "#9a78e6", "500": "#4b2a8a", "600": "#3c2170", "700": "#2e1956", "800": "#20113d", "900": "#130a25" },
  },
  {
    id: "graphite",
    label: "Graphite",
    scale: { "200": "#e5e7eb", "300": "#cbd5e1", "400": "#94a3b8", "500": "#3f4550", "600": "#33383f", "700": "#272b31", "800": "#1c1f23", "900": "#121417" },
  },
];

export const DEFAULT_THEME = "wine";
export const THEME_STORAGE_KEY = "pmb:theme:v1";

// ---------- helpers (shared by the settings page and the no-flash startup script) ----------

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHsl([r, g, b]: [number, number, number]): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/** Build a full light→dark scale from one picked colour (keeps its hue, sets lightness per step). */
export function scaleFromColour(hex: string): AccentScale {
  const [h, s] = rgbToHsl(hexToRgb(hex));
  const sat = Math.max(0.35, Math.min(0.85, s));
  const L = { "200": 0.88, "300": 0.78, "400": 0.62, "500": 0.28, "600": 0.22, "700": 0.17, "800": 0.12, "900": 0.08 } as const;
  return Object.fromEntries(Object.entries(L).map(([k, l]) => [k, hslToHex(h, sat, l)])) as AccentScale;
}

/** "r g b" strings for CSS variables (so Tailwind opacity like accent-500/40 works). */
export function cssVars(scale: AccentScale): Record<string, string> {
  return Object.fromEntries(Object.entries(scale).map(([k, hex]) => [`--accent-${k}`, hexToRgb(hex).join(" ")]));
}

export interface ThemeChoice {
  id: string;
  /** Only for id "custom". */
  colour?: string;
}

export function scaleFor(choice: ThemeChoice | null | undefined): AccentScale {
  if (choice?.id === "custom" && choice.colour && /^#[0-9a-f]{6}$/i.test(choice.colour)) return scaleFromColour(choice.colour);
  return (THEMES.find((t) => t.id === choice?.id) ?? THEMES.find((t) => t.id === DEFAULT_THEME)!).scale;
}

/**
 * Tiny script run in <head> before the page paints, so your colour shows immediately (no flash of the default).
 * It only reads your saved choice from this device and sets CSS variables.
 */
export function themeBootScript(): string {
  const themes = Object.fromEntries(THEMES.map((t) => [t.id, cssVars(t.scale)]));
  return `(function(){try{var t=${JSON.stringify(themes)};var c=JSON.parse(localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})||"null");var v=c&&c.vars?c.vars:(c&&t[c.id])||t[${JSON.stringify(DEFAULT_THEME)}];var r=document.documentElement;for(var k in v){r.style.setProperty(k,v[k]);}}catch(e){}})();`;
}
