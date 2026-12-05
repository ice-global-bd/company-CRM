"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, Notice } from "@/components/ui/card";
import { Form } from "@/components/ui/form";
import { toast, withToast } from "@/components/ui/toast";
import { api, reloadUser, signOut, useSession } from "@/data/api/session";

/** Password and second factor of the signed-in account. */
export function PasswordAndSecondFactor() {
  const on = useSession()?.user.mfa;
  const [secret, setSecret] = useState("");
  const [round, setRound] = useState(0);
  return (
    <div className="space-y-4">
      <Card title="Change password">
        <Form
          key={round}
          submitLabel="Change password"
          fields={[
            {
              name: "current",
              label: "Current password",
              type: "password",
              existing: true,
              full: true,
            },
            { name: "next", label: "New password", type: "password" },
            { name: "again", label: "Repeat new password", type: "password" },
          ]}
          validate={(v): Record<string, string> => {
            if (v.next && String(v.next).length < 12)
              return { next: "Use at least 12 characters" };
            return v.again && v.again !== v.next
              ? { again: "Passwords do not match" }
              : {};
          }}
          onSubmit={async (v) => {
            await withToast(
              api("/auth/password", {
                body: {
                  currentPassword: String(v.current),
                  newPassword: String(v.next),
                },
              }),
              "Password changed",
            );
            setRound(round + 1);
          }}
        />
      </Card>
      <Card title="Second factor">
        {on ? (
          <p>
            On. Signing in asks for a code from your authenticator app. If you
            lose the device, an administrator can remove it.
          </p>
        ) : secret ? (
          <div className="space-y-3">
            <p>Add this key to an authenticator app, then enter its code.</p>
            <code className="block break-all rounded-card bg-neutral-bg p-3">
              {secret.match(/.{1,4}/g)?.join(" ")}
            </code>
            <Form
              submitLabel="Turn on"
              fields={[{ name: "code", label: "6-digit code", full: true }]}
              onSubmit={async (v) => {
                await withToast(
                  api("/auth/mfa/enable", { body: { code: String(v.code) } }),
                  "Second factor is on",
                );
                await reloadUser();
              }}
            />
          </div>
        ) : (
          <>
            <p className="mb-3">
              Off. Turning it on protects your account if the password leaks.
            </p>
            <Button
              variant="secondary"
              onClick={() =>
                void api<{ secret: string }>("/auth/mfa/setup", {
                  method: "POST",
                })
                  .then((r) => setSecret(r.secret))
                  .catch((e: Error) => toast(e.message, true))
              }
            >
              Set up
            </Button>
          </>
        )}
      </Card>
    </div>
  );
}

export function SignOutCard() {
  return (
    <section id="sessions">
      <Card title="Sessions">
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void signOut()}>Sign out</Button>
          <Button variant="danger" onClick={() => void signOut(true)}>
            Sign out on every device
          </Button>
        </div>
      </Card>
    </section>
  );
}

export function NotSavedYet() {
  return (
    <Notice tone="warning">
      These choices are not saved to the server yet. They reset when you leave
      the page.
    </Notice>
  );
}
