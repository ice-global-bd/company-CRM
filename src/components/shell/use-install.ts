"use client";
import { useSyncExternalStore } from "react";

interface InstallPrompt extends Event {
  prompt: () => Promise<unknown>;
}

let deferred: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const emit = () => {
  for (const listener of listeners) listener();
};

// Registered at module load so the browser's one-off event is not missed.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferred = event as InstallPrompt;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    emit();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** "installed" when already opened from the home screen. */
function snapshot() {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return standalone ? "installed" : deferred ? "ready" : "manual";
}

export function useInstall() {
  const state = useSyncExternalStore(subscribe, snapshot, () => "installed");
  return {
    state,
    prompt: async () => {
      await deferred?.prompt();
      deferred = null;
      emit();
    },
  };
}
