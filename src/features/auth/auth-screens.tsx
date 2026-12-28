"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LinkButton } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { Form } from "@/components/ui/form";
import { isLive } from "@/config/env";
import { api, signIn, verifyCode } from "@/data/api/session";

const note = isLive ? null : (
  <p className="mt-3 text-[0.8125rem] text-ink-2">
    Demonstration only. Any well-formed input is accepted; nothing is checked or
    stored. Do not enter a real password.
  </p>
);

/** Runs a form's request and shows the server's reason if it is refused. */
function useAttempt() {
  const [problem, setProblem] = useState("");
  const attempt = async (work: () => Promise<void>) => {
    setProblem("");
    try {
      await work();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "That did not work.");
    }
  };
  const shown = problem ? (
    <div role="alert" className="mb-3">
      <Notice tone="danger">{problem}</Notice>
    </div>
  ) : null;
  return { attempt, shown };
}

function Heading({ title, text }: { title: string; text: string }) {
  return (
    <div className="mb-4">
      <h1 className="text-[1.375rem] font-bold">{title}</h1>
      <p className="text-[0.875rem] text-ink-2">{text}</p>
    </div>
  );
}

export function SignIn() {
  const router = useRouter();
  const { attempt, shown } = useAttempt();
  return (
    <>
      <Heading title="Sign in" text="ICE Global staff access" />
      {shown}
      <Form
        submitLabel="Sign in"
        fields={[
          // Connected mode also takes the plain name of a development account.
          {
            name: "email",
            label: isLive ? "Email or username" : "Email",
            type: isLive ? "text" : "email",
            full: true,
          },
          {
            name: "password",
            label: "Password",
            type: "password",
            existing: isLive,
            full: true,
          },
        ]}
        onSubmit={async (v) => {
          if (!isLive) return router.push("/sign-in/verify");
          await attempt(async () => {
            const next = await signIn(String(v.email), String(v.password));
            router.push(next === "done" ? "/" : "/sign-in/verify");
          });
        }}
      />
      <LinkButton href="/recover" variant="ghost" size="sm">
        Forgotten password?
      </LinkButton>
      {note}
    </>
  );
}

export function Verify() {
  const router = useRouter();
  const { attempt, shown } = useAttempt();
  return (
    <>
      <Heading
        title="Second factor"
        text="Enter the 6-digit code from your authenticator."
      />
      {shown}
      <Form
        submitLabel="Verify"
        fields={[{ name: "code", label: "6-digit code", full: true }]}
        validate={(v): Record<string, string> =>
          /^\d{6}$/.test(String(v.code)) || !v.code
            ? {}
            : { code: "Enter exactly 6 digits" }
        }
        onSubmit={async (v) => {
          if (!isLive) return router.push("/");
          await attempt(async () => {
            await verifyCode(String(v.code));
            router.push("/");
          });
        }}
      />
      <LinkButton href="/sign-in" variant="ghost" size="sm">
        Back to sign in
      </LinkButton>
      {note}
    </>
  );
}

export function Recover() {
  const [sent, setSent] = useState(false);
  return (
    <>
      <Heading title="Recover access" text="Request a recovery link." />
      {isLive ? (
        <Notice>
          Ask an owner or system administrator for a new password link. Email is
          not connected yet.
        </Notice>
      ) : sent ? (
        <Notice>
          In the real system, a link would be sent if the account exists. No
          email is sent in this demo.
        </Notice>
      ) : (
        <Form
          submitLabel="Request link"
          fields={[
            { name: "email", label: "Email", type: "email", full: true },
          ]}
          onSubmit={() => setSent(true)}
        />
      )}
      <LinkButton href="/sign-in" variant="ghost" size="sm">
        Back to sign in
      </LinkButton>
    </>
  );
}

/** Opened from a one-time link. The token stays after "#", so it is not sent in the address. */
export function SetPassword() {
  const { attempt, shown } = useAttempt();
  const [done, setDone] = useState(false);
  return (
    <>
      <Heading title="Choose a password" text="At least 12 characters." />
      {shown}
      {done ? (
        <Notice tone="success">Your password is set.</Notice>
      ) : (
        <Form
          submitLabel="Set password"
          fields={[
            {
              name: "password",
              label: "New password",
              type: "password",
              full: true,
            },
            {
              name: "again",
              label: "Repeat new password",
              type: "password",
              full: true,
            },
          ]}
          validate={(v): Record<string, string> => {
            if (v.password && String(v.password).length < 12)
              return { password: "Use at least 12 characters" };
            return v.again && v.again !== v.password
              ? { again: "Passwords do not match" }
              : {};
          }}
          onSubmit={(v) =>
            attempt(async () => {
              await api("/auth/accept-invite", {
                body: {
                  token: window.location.hash.slice(1),
                  password: String(v.password),
                },
              });
              setDone(true);
            })
          }
        />
      )}
      <LinkButton href="/sign-in" variant="ghost" size="sm">
        Go to sign in
      </LinkButton>
    </>
  );
}

export function SessionExpired() {
  return (
    <>
      <Heading
        title="Session expired"
        text="For safety you were signed out. Sign in again to continue."
      />
      <LinkButton href="/sign-in" variant="secondary" size="lg">
        Sign in again
      </LinkButton>
    </>
  );
}

export function NoAccess() {
  return (
    <>
      <Heading
        title="No access"
        text="This account does not have access to the CRM. Contact an owner or administrator."
      />
      <LinkButton href="/sign-in" variant="secondary" size="lg">
        Back to sign in
      </LinkButton>
    </>
  );
}
