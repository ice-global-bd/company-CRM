"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LinkButton } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { Form } from "@/components/ui/form";

const note = (
  <p className="mt-3 text-xs text-ink-2">
    Demonstration only. Any well-formed input is accepted; nothing is checked or
    stored. Do not enter a real password.
  </p>
);

function Heading({ title, text }: { title: string; text: string }) {
  return (
    <div className="mb-4">
      <h1 className="text-[22px] font-bold">{title}</h1>
      <p className="text-[14px] text-ink-2">{text}</p>
    </div>
  );
}

export function SignIn() {
  const router = useRouter();
  return (
    <>
      <Heading title="Sign in" text="ICE Global staff access" />
      <Form
        submitLabel="Sign in"
        fields={[
          { name: "email", label: "Email", type: "email", full: true },
          { name: "password", label: "Password", type: "password", full: true },
        ]}
        onSubmit={() => router.push("/sign-in/verify")}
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
  return (
    <>
      <Heading
        title="Second factor"
        text="Enter the 6-digit code from your authenticator."
      />
      <Form
        submitLabel="Verify"
        fields={[{ name: "code", label: "6-digit code", full: true }]}
        validate={(v): Record<string, string> =>
          /^\d{6}$/.test(String(v.code)) || !v.code
            ? {}
            : { code: "Enter exactly 6 digits" }
        }
        onSubmit={() => router.push("/")}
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
      {sent ? (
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
