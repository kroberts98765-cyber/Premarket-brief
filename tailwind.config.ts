import type { Config } from "tailwindcss";

/**
 * THEME COLOURS: change these to restyle the whole app.
 * ink = background, sea = teal (positive), wine = burgundy (brand gradients, negative/high impact),
 * copper = amber, used only for small status markers (watch / medium impact / warnings).
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#0c0d0f", 900: "#0c0d0f", 800: "#141518", 700: "#1d1f23" },
        // Very dark grey used in the decorative gradients (replaces the old teal there).
        graphite: { 600: "#3a3d43", 700: "#2a2c31", 800: "#1f2125" },
        sea: { 300: "#a3dbd1", 400: "#6cbcb0", 500: "#3a8c84", 700: "#1e3f43" },
        copper: { 200: "#f6d2b8", 300: "#f0b48a", 400: "#e39566", 500: "#c8764a", 700: "#6e3a22" },
        // Theme accent (set at run time from Settings → Colour theme; see src/config/themes.ts).
        accent: Object.fromEntries(
          ["200", "300", "400", "500", "600", "700", "800", "900"].map((k) => [k, `rgb(var(--accent-${k}) / <alpha-value>)`]),
        ),
        // Chart bars: validated for colour-blind separation on the dark background.
        up: "#34b5a2",
        down: "#b8475f",
        wine: { 200: "#f4cfd6", 300: "#eba7b4", 400: "#d0707f", 500: "#5c1123", 600: "#480d1c", 700: "#360a15", 800: "#26070f", 900: "#190409" },
      },
      keyframes: {
        indeterminate: { "0%": { transform: "translateX(-100%)" }, "100%": { transform: "translateX(350%)" } },
        drop: { "0%": { opacity: "0", transform: "translateY(-6px)" }, "100%": { opacity: "1", transform: "translateY(0)" } },
      },
      animation: { indeterminate: "indeterminate 1.3s ease-in-out infinite", drop: "drop 0.22s ease-out" },
      fontFamily: {
        display: ['"Manrope"', "system-ui", "-apple-system", "sans-serif"],
        sans: ['"Inter"', "system-ui", "-apple-system", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
