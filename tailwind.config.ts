import type { Config } from "tailwindcss";

/**
 * THEME COLOURS: change these to restyle the whole app.
 * ink = background, sea = teal (positive), copper = warm accent, wine = burgundy (negative/high impact).
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#0b1215", 900: "#0b1215", 800: "#111b1f", 700: "#18252a" },
        sea: { 300: "#a3dbd1", 400: "#6cbcb0", 500: "#3a8c84", 700: "#1e3f43" },
        copper: { 200: "#f6d2b8", 300: "#f0b48a", 400: "#e39566", 500: "#c8764a", 700: "#6e3a22" },
        // Chart bars: validated for colour-blind separation on the dark background.
        up: "#34b5a2",
        down: "#b8475f",
        wine: { 300: "#eba7b4", 400: "#d0707f", 500: "#9a3045", 700: "#5a1f2b", 900: "#3a121b" },
      },
      keyframes: {
        indeterminate: { "0%": { transform: "translateX(-100%)" }, "100%": { transform: "translateX(350%)" } },
      },
      animation: { indeterminate: "indeterminate 1.3s ease-in-out infinite" },
      fontFamily: {
        display: ['"Manrope"', "system-ui", "-apple-system", "sans-serif"],
        sans: ['"Inter"', "system-ui", "-apple-system", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
