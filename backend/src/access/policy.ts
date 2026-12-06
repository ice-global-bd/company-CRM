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

type Access = "full" | "limited" | "none";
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

export function accessFor(role: RoleId, module: ModuleKey): Access {
  return matrix[module][roleIds.indexOf(role)] ?? "none";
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
