"use client";
import { useSyncExternalStore } from "react";
import { env } from "@/config/env";
import type { RoleId, User } from "../types";

/**
 * The signed-in session. Tokens are kept in localStorage so a reload does not sign
 * the person out; the server rotates the refresh token and can revoke the session.
 */
export interface Session {
  accessToken: string;
  refreshToken: string;
  user: User & { role: RoleId };
}

const KEY = "ice-crm-session";
const CHALLENGE = "ice-crm-challenge";
let current: Session | null | undefined;
/** True after the server ended the session, so the right screen is shown. */
let expired = false;
const listeners = new Set<() => void>();

function stored(): Session | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {
    return null;
  }
}

export function getSession(): Session | null {
  if (typeof window === "undefined") return null;
  if (current === undefined) current = stored();
  return current;
}

export const sessionExpired = () => expired;

function setSession(next: Session | null) {
  current = next;
  if (next) localStorage.setItem(KEY, JSON.stringify(next));
  else localStorage.removeItem(KEY);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Signing in or out in another tab applies here too.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    current = stored();
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** `undefined` while the page is still being prepared. */
export function useSession(): Session | null | undefined {
  return useSyncExternalStore(subscribe, getSession, () => undefined);
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function send(path: string, init: RequestInit, token?: string) {
  const headers = new Headers(init.headers);
  if (token) headers.set("authorization", `Bearer ${token}`);
  if (typeof init.body === "string")
    headers.set("content-type", "application/json");
  try {
    return await fetch(`${env.apiBaseUrl}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(
      "Cannot reach the server. Check that the backend is running.",
      0,
    );
  }
}

async function failure(response: Response) {
  const body = await response.json().catch(() => null);
  const message = Array.isArray(body?.message)
    ? body.message.join(". ")
    : body?.message;
  return new ApiError(
    response.status === 429
      ? "Too many requests. Wait a minute and try again."
      : (message ?? "The server could not complete this."),
    response.status,
  );
}

/** Only one tab refreshes at a time, because each refresh token works once. */
async function refresh(used: string) {
  await navigator.locks.request("ice-crm-refresh", async () => {
    const latest = stored();
    if (!latest) return;
    if (latest.accessToken !== used) {
      current = latest;
      return;
    }
    const response = await send("/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refreshToken: latest.refreshToken }),
    });
    if (response.ok) setSession(pick(await response.json()));
    else if (response.status === 401) {
      expired = true;
      setSession(null);
    } else throw await failure(response);
  });
}

/** A request as the signed-in person, renewing the session when it has lapsed. */
export async function request(path: string, init: RequestInit = {}) {
  const token = getSession()?.accessToken;
  let response = await send(path, init, token);
  if (response.status === 401 && token) {
    await refresh(token);
    const renewed = getSession()?.accessToken;
    if (renewed) response = await send(path, init, renewed);
  }
  if (!response.ok) throw await failure(response);
  return response;
}

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const { body } = options;
  const response = await request(path, {
    method: options.method ?? (body === undefined ? "GET" : "POST"),
    body:
      body === undefined || body instanceof FormData
        ? body
        : JSON.stringify(body),
  });
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

// --- Signing in and out -----------------------------------------------------

type SignInReply = Session & { mfaRequired?: boolean; challengeToken?: string };

const pick = ({ accessToken, refreshToken, user }: Session): Session => ({
  accessToken,
  refreshToken,
  user,
});

async function open(path: string, body: unknown) {
  const response = await send(path, {
    method: "POST",
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await failure(response);
  return (await response.json()) as SignInReply;
}

function start(reply: SignInReply) {
  expired = false;
  sessionStorage.removeItem(CHALLENGE);
  setSession(pick(reply));
}

export async function signIn(email: string, password: string) {
  const reply = await open("/auth/login", { email, password });
  if (reply.mfaRequired) {
    sessionStorage.setItem(CHALLENGE, reply.challengeToken ?? "");
    return "second-factor" as const;
  }
  start(reply);
  return "done" as const;
}

export async function verifyCode(code: string) {
  const challengeToken = sessionStorage.getItem(CHALLENGE);
  if (!challengeToken) throw new Error("Sign in with your password first.");
  start(await open("/auth/mfa", { challengeToken, code }));
}

export async function signOut(everywhere = false) {
  try {
    await api(everywhere ? "/auth/logout-all" : "/auth/logout", {
      method: "POST",
    });
  } catch {
    // The local session is cleared even if the server cannot be reached.
  }
  expired = false;
  setSession(null);
}

/** Picks up a changed name, role or second factor. */
export async function reloadUser() {
  const me = await api<{ user: Session["user"] }>("/auth/me");
  const session = getSession();
  if (session) setSession({ ...session, user: me.user });
}
