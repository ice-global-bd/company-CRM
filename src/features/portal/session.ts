"use client";
import { env, isLive } from "@/config/env";
import { crm } from "@/data";
import { demoPortalView } from "@/data/mock/actions";
import type { PortalView } from "@/data/types";

/**
 * The client's own session, kept apart from staff sign-in (different storage
 * key, different server routes). In the demonstration there is no server: the
 * "session" just names the sample client whose page is shown.
 */
const KEY = "ice-client-portal";

interface Stored {
  token?: string;
  demoClientId?: string;
}

function stored(): Stored | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {
    return null;
  }
}

const save = (value: Stored | null) =>
  value
    ? localStorage.setItem(KEY, JSON.stringify(value))
    : localStorage.removeItem(KEY);

export class SignedOut extends Error {}

async function call<T>(path: string, body?: unknown, token?: string) {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  if (token) headers.authorization = `Bearer ${token}`;
  let response: Response;
  try {
    response = await fetch(`${env.apiBaseUrl}/portal${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("We cannot reach the server. Please try again later.");
  }
  if (response.status === 401 && token) throw new SignedOut();
  if (!response.ok) {
    const reply = await response.json().catch(() => null);
    throw new Error(
      response.status === 429
        ? "Too many attempts. Please wait a minute and try again."
        : Array.isArray(reply?.message)
          ? "Please check what you typed."
          : (reply?.message ?? "Something went wrong. Please try again."),
    );
  }
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export async function signIn(email: string, password: string) {
  const reply = await call<{ token: string }>("/login", { email, password });
  save({ token: reply.token });
}

/** From the one-time link; the token sits after "#", so it is never sent in the address. */
export async function setPassword(token: string, password: string) {
  if (!isLive) {
    const demoClientId = token.replace(/^demo-/, "");
    save({ demoClientId });
    return;
  }
  await call("/set-password", { token, password });
}

export async function loadView(): Promise<PortalView> {
  const session = stored();
  if (!isLive) {
    if (!session?.demoClientId) throw new SignedOut();
    return demoPortalView(
      crm as unknown as Parameters<typeof demoPortalView>[0],
      session.demoClientId,
    );
  }
  if (!session?.token) throw new SignedOut();
  try {
    return await call<PortalView>("/me", undefined, session.token);
  } catch (error) {
    if (error instanceof SignedOut) save(null);
    throw error;
  }
}

export async function signOut() {
  const token = stored()?.token;
  save(null);
  if (isLive && token) await call("/logout", {}, token).catch(() => {});
}

/** Demonstration only: open the page as one of the sample clients. */
export function demoSignIn(clientId: string) {
  save({ demoClientId: clientId });
}
