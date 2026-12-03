"use client";
import { useSyncExternalStore } from "react";
import type { RoleId } from "./types";

/** Demo-only preferences. Nothing else is kept in localStorage. */
export interface Preferences {
  role: RoleId;
  collapsed: boolean;
  compact: boolean;
  theme: "light" | "dark" | "system";
  forceError: boolean;
  forceEmpty: boolean;
  demoFigures: boolean;
  /** Board column widths the user has set, in pixels. Absent means automatic. */
  boardWidths: Record<string, number>;
  /** Column widths per table, once the user has resized one. */
  tableWidths: Record<string, Record<string, number>>;
}

const defaults: Preferences = {
  role: "owner",
  collapsed: false,
  compact: false,
  theme: "light",
  forceError: false,
  forceEmpty: false,
  demoFigures: false,
  boardWidths: {},
  tableWidths: {},
};

const KEY = "ice-crm-demo";
let current: Preferences | null = null;
const listeners = new Set<() => void>();

export function getPreferences(): Preferences {
  if (typeof window === "undefined") return defaults;
  if (!current) {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
      // Failure switches never survive a reload, so a demo cannot get stuck.
      current = { ...defaults, ...saved, forceError: false, forceEmpty: false };
    } catch {
      current = { ...defaults };
    }
  }
  return current as Preferences;
}

export function setPreferences(patch: Partial<Preferences>) {
  current = { ...getPreferences(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Storage unavailable: preferences last for this page only.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePreferences() {
  return useSyncExternalStore(subscribe, getPreferences, () => defaults);
}

const staffByRole: Record<RoleId, string> = {
  owner: "u-owner",
  sysadmin: "u-sys",
  ops: "u-ops",
  counsellor: "u-c1",
  finance: "u-fin",
  marketing: "u-mkt",
  reviewer: "u-rev",
};

export function useCurrentUserId() {
  return staffByRole[usePreferences().role];
}
