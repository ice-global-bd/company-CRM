/** Server-side authorisation (specification 4.3). The frontend only hides controls. */
import { RoleId, roleIds } from "../config/lists.js";

export type Action = "read" | "create" | "update";
export type ModuleKey =
  | "overview"
  | "leads"
  | "clients"
  | "inbox"
  | "tasks"
  | "applications"
  | "documents"
  | "finance"
  | "reports"
  | "knowledge"
  | "chatbot"
  | "integrations"
  | "team"
  | "audit"
  | "settings"
  | "self";

export type Access = "full" | "limited" | "none";
export const accessLevels: Access[] = ["full", "limited", "none"];
const F = "full";
const L = "limited";
const N = "none";

// Order: owner, sysadmin, ops, counsellor, finance, marketing, reviewer
const matrix: Record<ModuleKey, Access[]> = {
  overview: [F, L, F, L, L, L, L],
  leads: [F, N, F, L, L, N, N],
  clients: [F, N, F, L, L, N, N],
  inbox: [F, N, F, L, N, N, N],
  tasks: [F, N, F, L, L, N, N],
  applications: [F, N, F, L, L, N, N],
  // Not a navigation item. Finance staff do not open personal documents until
  // the owner decides otherwise.
  documents: [F, N, F, L, N, N, N],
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

const READ: Action[] = ["read"];
const WRITE: Action[] = ["read", "create", "update"];

/** What "limited" allows beyond reading. Anything not listed is read only. */
const limited: Partial<Record<RoleId, Partial<Record<ModuleKey, Action[]>>>> = {
  counsellor: {
    leads: WRITE,
    clients: ["read", "update"],
    inbox: WRITE,
    tasks: WRITE,
    applications: WRITE,
    documents: WRITE,
  },
  finance: { tasks: WRITE },
  marketing: { knowledge: WRITE, chatbot: ["read", "update"] },
};

export const moduleKeys = Object.keys(matrix) as ModuleKey[];

/**
 * Changes the owner made on the Configuration page, on top of the defaults
 * above. Loaded from the settings table when the server starts and replaced
 * whenever they are saved.
 */
export type RoleAccessChanges = Partial<
  Record<ModuleKey, Partial<Record<RoleId, Access>>>
>;
let changes: RoleAccessChanges = {};

/** Never changeable, so nobody can lock the owner out or hide their own record. */
export const lockedAccess: Partial<Record<ModuleKey, RoleId[]>> = {
  team: ["owner"],
  settings: ["owner"],
  audit: ["owner"],
  self: [...roleIds],
};

export const isLocked = (role: RoleId, module: ModuleKey) =>
  lockedAccess[module]?.includes(role) ?? false;

export function defaultAccess(role: RoleId, module: ModuleKey): Access {
  return matrix[module][roleIds.indexOf(role)] ?? "none";
}

/** Keeps only known roles, modules and levels, and leaves locked cells alone. */
export function cleanRoleAccess(input: unknown): RoleAccessChanges {
  const clean: RoleAccessChanges = {};
  if (!input || typeof input !== "object") return clean;
  for (const [module, row] of Object.entries(
    input as Record<string, unknown>,
  )) {
    if (
      !moduleKeys.includes(module as ModuleKey) ||
      !row ||
      typeof row !== "object"
    )
      continue;
    for (const [role, level] of Object.entries(
      row as Record<string, unknown>,
    )) {
      const key = module as ModuleKey;
      if (
        !roleIds.includes(role as RoleId) ||
        !accessLevels.includes(level as Access) ||
        isLocked(role as RoleId, key) ||
        level === defaultAccess(role as RoleId, key)
      )
        continue;
      clean[key] = { ...clean[key], [role]: level as Access };
    }
  }
  return clean;
}

export function setRoleAccess(next: unknown) {
  changes = cleanRoleAccess(next);
}

export const currentRoleAccess = () => changes;

export function accessFor(role: RoleId, module: ModuleKey): Access {
  return changes[module]?.[role] ?? defaultAccess(role, module);
}

export function can(role: RoleId, module: ModuleKey, action: Action) {
  const access = accessFor(role, module);
  if (access === "full") return true;
  if (access === "none") return false;
  return (limited[role]?.[module] ?? READ).includes(action);
}

export function permissionsFor(role: RoleId) {
  return Object.fromEntries(
    (Object.keys(matrix) as ModuleKey[]).map((module) => [
      module,
      {
        access: accessFor(role, module),
        actions: WRITE.filter((action) => can(role, module, action)),
      },
    ]),
  );
}
