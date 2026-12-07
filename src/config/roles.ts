import type { RoleId } from "@/data/types";

export type Access = "full" | "limited" | "none";
export type ModuleKey =
  | "overview"
  | "leads"
  | "clients"
  | "inbox"
  | "tasks"
  | "applications"
  | "finance"
  | "reports"
  | "knowledge"
  | "chatbot"
  | "integrations"
  | "team"
  | "audit"
  | "settings"
  | "self";

const F = "full";
const L = "limited";
const N = "none";

export const roleIds: RoleId[] = [
  "owner",
  "sysadmin",
  "ops",
  "counsellor",
  "finance",
  "marketing",
  "reviewer",
];

/** Spec 4.3 (proposed). Controls only what this mock UI shows; it is not authorisation. */
const matrix: Record<ModuleKey, Access[]> = {
  overview: [F, L, F, L, L, L, L],
  leads: [F, N, F, L, L, N, N],
  clients: [F, N, F, L, L, N, N],
  inbox: [F, N, F, L, N, N, N],
  tasks: [F, N, F, L, L, N, N],
  applications: [F, N, F, L, L, N, N],
  finance: [F, N, N, N, F, N, L],
  reports: [F, L, F, L, L, L, L],
  knowledge: [F, F, F, L, N, L, N],
  chatbot: [F, F, L, N, N, L, N],
  integrations: [F, F, L, N, N, N, N],
  team: [F, F, L, N, N, N, N],
  audit: [F, L, L, N, L, N, L],
  settings: [F, F, L, N, N, N, N],
  self: [F, F, F, F, F, F, F],
};

export const moduleKeys = Object.keys(matrix) as ModuleKey[];

export function defaultAccess(role: RoleId, module: ModuleKey): Access {
  return matrix[module][roleIds.indexOf(role)] ?? "none";
}

/** Changes from the defaults, set on the Configuration page. */
export type RoleAccessChanges = Partial<
  Record<ModuleKey, Partial<Record<RoleId, Access>>>
>;

/** Kept in step with the server (`backend/src/access/policy.ts`). */
export const lockedAccess: Partial<Record<ModuleKey, RoleId[]>> = {
  team: ["owner"],
  settings: ["owner"],
  audit: ["owner"],
  self: [...roleIds],
};

export const isLocked = (role: RoleId, module: ModuleKey) =>
  lockedAccess[module]?.includes(role) ?? false;

let changes: RoleAccessChanges = {};
const listeners = new Set<() => void>();

/** Applies saved changes; screens showing menus read them again. */
export function setRoleAccessChanges(next: RoleAccessChanges) {
  changes = next ?? {};
  for (const listener of listeners) listener();
}

export const roleAccessChanges = () => changes;

export function subscribeRoleAccess(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function accessFor(role: RoleId, module: ModuleKey): Access {
  return changes[module]?.[role] ?? defaultAccess(role, module);
}
