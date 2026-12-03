/**
 * Shell and common strings. Module screen text is not yet extracted
 * (see context/progress-tracker.md); add `bn.ts` with the same shape later.
 */
export const t = {
  appName: "ICE Global CRM",
  demoData: "Demo data",
  demoNote:
    "Frontend demonstration. Nothing is saved permanently; a reload resets the data.",
  search: "Search leads, students, applications…",
  create: "Create",
  notifications: "Notifications",
  profile: "My profile",
  sessions: "Sessions",
  signOut: "Sign out",
  roleSwitcher: "Development only: preview as role",
  offline: "You are offline. This demo keeps working, but nothing can sync.",
  skip: "Skip to content",
} as const;
