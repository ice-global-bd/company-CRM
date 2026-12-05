"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef } from "react";
import { isLive } from "@/config/env";
import { reloadUser, sessionExpired, useSession } from "@/data/api/session";
import { setPreferences, usePreferences } from "@/data/preferences";

/**
 * With a backend, the CRM screens are only drawn for a signed-in person. This is
 * convenience only: the server refuses every request without a valid session.
 */
export function SessionGate({ children }: { children: ReactNode }) {
  const session = useSession();
  const router = useRouter();
  const client = useQueryClient();
  const { role } = usePreferences();
  const userId = session?.user.id;
  const userRole = session?.user.role;
  const previous = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (isLive && session === null)
      router.replace(sessionExpired() ? "/session-expired" : "/sign-in");
  }, [session, router]);

  useEffect(() => {
    if (!isLive) return;
    // Nothing read for one person may be shown to the next.
    if (previous.current !== userId) client.clear();
    previous.current = userId;
    if (userId) void reloadUser().catch(() => {});
  }, [userId, client]);

  useEffect(() => {
    if (isLive && userRole)
      setPreferences({ role: userRole, demoFigures: false });
  }, [userRole]);

  if (!isLive) return children;
  if (!session || role !== session.user.role)
    return (
      <p role="status" className="p-8 text-center text-ink-2">
        Loading…
      </p>
    );
  return children;
}
