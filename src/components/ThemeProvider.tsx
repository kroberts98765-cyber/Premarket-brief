"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { cssVars, DEFAULT_THEME, scaleFor, THEME_STORAGE_KEY, type ThemeChoice } from "@/config/themes";

const Ctx = createContext<{ theme: ThemeChoice; setTheme: (t: ThemeChoice) => void }>({ theme: { id: DEFAULT_THEME }, setTheme: () => {} });

export function useTheme() {
  return useContext(Ctx);
}

function apply(choice: ThemeChoice) {
  const vars = cssVars(scaleFor(choice));
  for (const [k, v] of Object.entries(vars)) document.documentElement.style.setProperty(k, v);
  return vars;
}

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeChoice>({ id: DEFAULT_THEME });

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(THEME_STORAGE_KEY) ?? "null") as (ThemeChoice & { vars?: unknown }) | null;
      if (saved?.id) setThemeState({ id: saved.id, colour: saved.colour });
    } catch {
      /* default theme */
    }
  }, []);

  const setTheme = useCallback((t: ThemeChoice) => {
    setThemeState(t);
    const vars = apply(t);
    try {
      // Save the computed colours too, so the startup script can apply a custom colour instantly.
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ ...t, vars }));
    } catch {
      /* not important */
    }
  }, []);

  return <Ctx.Provider value={{ theme, setTheme }}>{children}</Ctx.Provider>;
}
