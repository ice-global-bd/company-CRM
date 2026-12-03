"use client";
import { accessFor, type ModuleKey } from "@/config/roles";
import { useList } from "@/data";
import { useCurrentUserId, usePreferences } from "@/data/preferences";
import type { Lead } from "@/data/types";

export function useAccess(module: ModuleKey) {
  return accessFor(usePreferences().role, module);
}

/** Counsellors preview only their own and unassigned records. Display only, not enforcement. */
export function useScopedLeads() {
  const query = useList("leads");
  const { role } = usePreferences();
  const me = useCurrentUserId();
  const data =
    role === "counsellor"
      ? query.data?.filter((l) => !l.ownerId || l.ownerId === me)
      : query.data;
  return { ...query, data };
}

export function useStaff() {
  const query = useList("users");
  const users = query.data ?? [];
  const nameOf = (id?: string) =>
    id ? (users.find((u) => u.id === id)?.name ?? "Unknown") : "Unassigned";
  const counsellors = users
    .filter((u) => u.role === "counsellor")
    .map((u): [string, string] => [u.id, u.name]);
  const everyone = users
    .filter((u) => u.status === "Active")
    .map((u): [string, string] => [u.id, u.name]);
  return { users, nameOf, counsellors, everyone };
}

export function leadName(leads: Lead[] | undefined, id?: string) {
  return leads?.find((l) => l.id === id)?.fullName ?? (id ? id : "—");
}

export const leadOptions = (leads: Lead[] | undefined) =>
  (leads ?? []).map((l): [string, string] => [l.id, `${l.fullName} (${l.id})`]);

/** Marketing sees aggregates only; others see masked contact details until revealed. */
export function useCanReveal() {
  const { role } = usePreferences();
  return role !== "marketing" && role !== "reviewer";
}
