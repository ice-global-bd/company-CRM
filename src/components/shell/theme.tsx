"use client";
import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { IconButton } from "@/components/ui/button";
import {
  getPreferences,
  type Preferences,
  setPreferences,
  usePreferences,
} from "@/data/preferences";
import { cn } from "@/lib/format";
import { chromeColor } from "./theme-script";

const query = "(prefers-color-scheme: dark)";

function useSystemDark() {
  return useSyncExternalStore(
    (listener) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", listener);
      return () => media.removeEventListener("change", listener);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

function applyTheme(theme: Preferences["theme"], systemDark: boolean) {
  const resolved =
    theme === "dark" || (theme === "system" && systemDark) ? "dark" : "light";
  const root = document.documentElement;
  const change = () => {
    root.dataset.theme = resolved;
  };
  // Fade between the two, but not on the first load.
  if (root.dataset.theme && root.dataset.theme !== resolved && document.startViewTransition)
    document.startViewTransition(change);
  else change();
  for (const meta of document.querySelectorAll('meta[name="theme-color"]'))
    meta.setAttribute("content", chromeColor[resolved]);
}

/** Keeps the document in step with the saved choice and the device setting. */
export function ThemeSync() {
  const { theme } = usePreferences();
  const systemDark = useSystemDark();
  useEffect(() => {
    applyTheme(getPreferences().theme, systemDark);
  }, [theme, systemDark]);
  return null;
}

function useIsDark() {
  const { theme } = usePreferences();
  const systemDark = useSystemDark();
  return theme === "dark" || (theme === "system" && systemDark);
}

/** One-tap light / dark switch for the top bar. */
export function ThemeButton({ className }: { className?: string }) {
  const dark = useIsDark();
  return (
    <IconButton
      label={dark ? "Switch to light mode" : "Switch to dark mode"}
      icon={dark ? Sun : Moon}
      className={cn("theme-button", className)}
      onClick={() => setPreferences({ theme: dark ? "light" : "dark" })}
    />
  );
}

const choices = [
  ["light", "Light", Sun],
  ["dark", "Dark", Moon],
  ["system", "Device", Monitor],
] as const;

export function ThemeChoice() {
  const { theme } = usePreferences();
  return (
    <fieldset className="pill-tabs quiet no-scrollbar">
      <legend className="sr-only">Appearance</legend>
      {choices.map(([id, label, Icon]) => (
        <button
          key={id}
          type="button"
          aria-pressed={theme === id}
          onClick={() => setPreferences({ theme: id })}
          className="pill-tab flex items-center gap-2"
        >
          <Icon className="size-4" aria-hidden />
          {label}
        </button>
      ))}
    </fieldset>
  );
}
