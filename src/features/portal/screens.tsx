"use client";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { Form } from "@/components/ui/form";
import { isLive } from "@/config/env";
import { useList } from "@/data";
import type { PortalView } from "@/data/types";
import { ClientProgress } from "./progress";
import {
  demoSignIn,
  loadView,
  SignedOut,
  setPassword,
  signIn,
  signOut,
} from "./session";

const MIN_PASSWORD = 10;

function Problem({ text }: { text: string }) {
  return text ? (
    <div role="alert" className="mb-3">
      <Notice tone="danger">{text}</Notice>
    </div>
  ) : null;
}

function Card({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-card bg-surface p-6 shadow-card">
      <h1 className="text-[1.375rem] font-bold">{title}</h1>
      <p className="mb-4 text-[0.9375rem] text-ink-2">{text}</p>
      {children}
    </div>
  );
}

/** The demonstration has no client accounts: pick a sample client instead. */
function DemoChooser() {
  const router = useRouter();
  const clients = useList("clients");
  const [id, setId] = useState("");
  return (
    <div className="mt-5 border-t border-line pt-4">
      <p className="mb-2 text-[0.875rem] text-ink-2">
        Demonstration: there are no client accounts. Choose a sample client to
        see their page.
      </p>
      <div className="flex gap-2">
        <select
          aria-label="Sample client"
          className="control"
          value={id}
          onChange={(e) => setId(e.target.value)}
        >
          <option value="">Choose a sample client…</option>
          {(clients.data ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.fullName}
            </option>
          ))}
        </select>
        <Button
          variant="secondary"
          disabled={!id}
          onClick={() => {
            demoSignIn(id);
            router.push("/portal");
          }}
        >
          Open
        </Button>
      </div>
    </div>
  );
}

export function PortalSignIn() {
  const router = useRouter();
  const [problem, setProblem] = useState("");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(new URLSearchParams(window.location.search).has("ready"));
  }, []);
  return (
    <Card
      title="See your application progress"
      text="Sign in with the email and password you set from your counsellor's link."
    >
      {ready && !problem ? (
        <div className="mb-3">
          <Notice tone="success">Your password is saved. Sign in below.</Notice>
        </div>
      ) : null}
      <Problem text={problem} />
      <Form
        submitLabel="Sign in"
        fields={[
          { name: "email", label: "Email", type: "email", full: true },
          {
            name: "password",
            label: "Password",
            type: "password",
            existing: true,
            full: true,
          },
        ]}
        onSubmit={async (v) => {
          setProblem("");
          if (!isLive) {
            setProblem(
              "This demonstration has no client accounts. Choose a sample client below.",
            );
            return;
          }
          try {
            await signIn(String(v.email), String(v.password));
            router.push("/portal");
          } catch (error) {
            setProblem(
              error instanceof Error ? error.message : "Please try again.",
            );
          }
        }}
      />
      <p className="mt-3 text-[0.875rem] text-ink-2">
        Forgotten your password, or no account yet? Ask your counsellor for a
        new link.
      </p>
      {isLive ? null : <DemoChooser />}
    </Card>
  );
}

export function PortalSetPassword() {
  const router = useRouter();
  const [problem, setProblem] = useState("");
  return (
    <Card
      title="Choose your password"
      text={`Your counsellor sent you this link. Choose a password of at least ${MIN_PASSWORD} characters to see your application progress.`}
    >
      <Problem text={problem} />
      <Form
        submitLabel="Save password"
        fields={[
          {
            name: "password",
            label: "New password",
            type: "password",
            full: true,
          },
          {
            name: "again",
            label: "Type it again",
            type: "password",
            full: true,
          },
        ]}
        validate={(v): Record<string, string> => {
          if (v.password && String(v.password).length < MIN_PASSWORD)
            return { password: `Use at least ${MIN_PASSWORD} characters` };
          return v.again && v.again !== v.password
            ? { again: "The two passwords are not the same" }
            : {};
        }}
        onSubmit={async (v) => {
          setProblem("");
          try {
            await setPassword(
              window.location.hash.slice(1),
              String(v.password),
            );
            router.push(isLive ? "/portal/sign-in?ready=1" : "/portal");
          } catch (error) {
            setProblem(
              error instanceof Error ? error.message : "Please try again.",
            );
          }
        }}
      />
      {isLive ? null : (
        <p className="mt-3 text-[0.8125rem] text-ink-2">
          Demonstration only: nothing is stored. Do not enter a real password.
        </p>
      )}
    </Card>
  );
}

export function PortalHome() {
  const router = useRouter();
  const [view, setView] = useState<PortalView>();
  const [problem, setProblem] = useState("");
  useEffect(() => {
    loadView()
      .then(setView)
      .catch((error) => {
        if (error instanceof SignedOut) router.replace("/portal/sign-in");
        else setProblem(error instanceof Error ? error.message : String(error));
      });
  }, [router]);
  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button
          size="sm"
          variant="ghost"
          icon={LogOut}
          onClick={() =>
            void signOut().then(() => router.replace("/portal/sign-in"))
          }
        >
          Sign out
        </Button>
      </div>
      <Problem text={problem} />
      {view ? (
        <ClientProgress view={view} />
      ) : problem ? null : (
        <p className="py-10 text-center text-ink-2" role="status">
          Loading your progress…
        </p>
      )}
    </>
  );
}
