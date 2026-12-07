"use client";
/**
 * Brings in the owner's role access changes so menus and pages match what the
 * server allows. With a server, it asks what the signed-in person may open;
 * in the demonstration the changes are kept in this browser.
 */
import { useEffect } from "react";
import { isLive } from "@/config/env";
import {
  type Access,
  defaultAccess,
  type ModuleKey,
  moduleKeys,
  type RoleAccessChanges,
  setRoleAccessChanges,
} from "@/config/roles";
import { api } from "@/data/api/session";
import { getPreferences, usePreferences } from "@/data/preferences";

type Me = { permissions: Record<string, { access: Access }> };

export function RoleAccessSync() {
  const { role } = usePreferences();
  useEffect(() => {
    if (!isLive) {
      setRoleAccessChanges(getPreferences().roleAccess ?? {});
      return;
    }
    let live = true;
    api<Me>("/auth/me")
      .then(({ permissions }) => {
        if (!live) return;
        const changes: RoleAccessChanges = {};
        for (const module of moduleKeys) {
          const access = permissions[module]?.access;
          if (access && access !== defaultAccess(role, module))
            changes[module as ModuleKey] = { [role]: access };
        }
        setRoleAccessChanges(changes);
      })
      .catch(() => {
        // Defaults stay; the server still refuses anything not allowed.
      });
    return () => {
      live = false;
    };
  }, [role]);
  return null;
}
