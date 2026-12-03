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

export function accessFor(role: RoleId, module: ModuleKey): Access {
  return matrix[module][roleIds.indexOf(role)] ?? "none";
}
