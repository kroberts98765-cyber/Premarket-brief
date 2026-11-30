// Colour rules used across the app, all in one place.
import type { Bias, Impact, Tone } from "./types";

export const toneText: Record<Tone, string> = {
  positive: "text-sea-300",
  negative: "text-wine-300",
  neutral: "text-slate-300",
  mixed: "text-slate-300",
};

/** Section dots are neutral: the headline already says the tone. */
export const toneDot: Record<Tone, string> = {
  positive: "bg-slate-500",
  negative: "bg-slate-500",
  neutral: "bg-slate-500",
  mixed: "bg-slate-500",
};

export const biasPill: Record<Bias, string> = {
  bullish: "bg-sea-500/20 text-sea-300 ring-1 ring-sea-400/30",
  bearish: "bg-wine-500/25 text-wine-300 ring-1 ring-wine-400/30",
  watch: "bg-white/5 text-slate-300 ring-1 ring-white/10",
};

export const impactPill: Record<Impact, string> = {
  High: "bg-wine-500/30 text-wine-300 ring-1 ring-wine-400/40",
  Medium: "bg-white/[0.07] text-slate-200 ring-1 ring-white/15",
  Low: "bg-transparent text-slate-400 ring-1 ring-white/10",
};

/** Dashboard tiles: a softer version of the banner's teal → wine gradient, frosted. */
export const glass = "bg-gradient-to-br from-graphite-700/80 via-white/[0.02] to-wine-700/65 backdrop-blur-xl ring-1 ring-white/10";

/** Solid-ish frosted bar for the sticky header and bottom tab bar (content must not show through). */
export const bar = "bg-ink-800/90 backdrop-blur-xl ring-1 ring-white/10 shadow-xl shadow-black/40";

/** Short word(s) for the banner, based on the macro tone. */
export const toneWord: Record<Tone, string> = {
  positive: "Risk-on",
  negative: "Risk-off",
  mixed: "Mixed signals",
  neutral: "Steady",
};
