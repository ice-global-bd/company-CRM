"use client";
/**
 * One place for the technical set-up: who may open what, which services are
 * connected and what each needs, website keys, and how the system is running.
 * Server secrets are never typed or shown here; see "Connections & keys".
 * Messaging (WhatsApp, Messenger, Instagram) keys are the exception: entered once on their own
 * tab, stored encrypted by the server, never shown again.
 */
import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle2,
  CircleAlert,
  CircleDashed,
  Lock,
  RotateCcw,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, LinkButton } from "@/components/ui/button";
import {
  Card,
  DetailList,
  Notice,
  PageHeader,
  Tabs,
} from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/overlay";
import { toast } from "@/components/ui/toast";
import { env, isLive } from "@/config/env";
import { roleLabels } from "@/config/lists";
import {
  type Access,
  type RoleAccessChanges,
  setRoleAccessChanges,
} from "@/config/roles";
import { crm } from "@/data";
import type { RoleAccessView, SystemStatus } from "@/data/adapter/actions";
import { usePreferences } from "@/data/preferences";
import type { RoleId } from "@/data/types";
import { ApiAccess } from "@/features/integrations/integrations";
import { AiReplies } from "./ai-replies";
import { Channels } from "./channels";
import { useAccess } from "@/features/shared/lookups";
import { cn } from "@/lib/format";

const moduleLabels: Record<string, [label: string, explains: string]> = {
  overview: ["Overview", "The home dashboard"],
  leads: ["Leads", "Enquiries, the lead board, contacts"],
  clients: ["Clients", "Client records and profiles"],
  inbox: ["Inbox & handoffs", "Chats and requests for a person"],
  tasks: ["Tasks & appointments", "Follow-ups and the calendar"],
  applications: ["Visa cases & documents", "Applications and their papers"],
  documents: ["Opening client files", "Checked by the server only"],
  finance: ["Money", "Bills, payments, spending"],
  reports: ["Reports", "Figures and charts"],
  knowledge: ["Knowledge base", "Facts the chatbot may use"],
  chatbot: ["Chatbot settings", "How the website chatbot behaves"],
  integrations: ["Integrations & status", "Connections, logs, website keys"],
  team: ["Team & access", "Staff accounts and roles"],
  audit: ["Audit log", "Who changed what"],
  settings: ["Settings & configuration", "Lists, templates, this page"],
  self: ["Own profile", "Everyone's own account"],
};

const levelLabels: Record<Access, string> = {
  full: "Full",
  limited: "Limited",
  none: "No access",
};

const levelTone = {
  full: "success",
  limited: "info",
  none: "neutral",
} as const;

// --- Role access ---------------------------------------------------------------

function RoleAccess() {
  const { role } = usePreferences();
  const owner = role === "owner";
  const view = useQuery({
    queryKey: ["config", "role-access"],
    queryFn: () => crm.actions.roleAccess(),
  });
  const [draft, setDraft] = useState<RoleAccessChanges | null>(null);
  const [confirming, setConfirming] = useState<"save" | "reset" | null>(null);

  if (view.isPending) return <p className="text-ink-2">Loading…</p>;
  if (view.isError || !view.data)
    return <Notice tone="danger">Role access could not be loaded.</Notice>;
  const data: RoleAccessView = view.data;
  const changes = draft ?? data.changes;
  const level = (module: string, r: RoleId): Access =>
    (changes as Record<string, Partial<Record<RoleId, Access>>>)[module]?.[r] ??
    data.defaults[module]?.[r] ??
    "none";
  const set = (module: string, r: RoleId, value: Access) => {
    const next = structuredClone(changes) as Record<
      string,
      Partial<Record<RoleId, Access>>
    >;
    const row = { ...(next[module] ?? {}) };
    if (value === data.defaults[module]?.[r]) delete row[r];
    else row[r] = value;
    if (Object.keys(row).length) next[module] = row;
    else delete next[module];
    setDraft(next as RoleAccessChanges);
  };
  const count = Object.values(changes).reduce(
    (n, row) => n + Object.keys(row ?? {}).length,
    0,
  );
  const dirty =
    draft !== null && JSON.stringify(draft) !== JSON.stringify(data.changes);

  const save = async (next: RoleAccessChanges, reason: string) => {
    try {
      const saved = await crm.actions.saveRoleAccess(next, reason);
      setRoleAccessChanges(saved.changes);
      setDraft(null);
      await view.refetch();
      toast("Role access saved. It applies straight away.");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Not saved.", true);
    }
  };

  return (
    <div className="space-y-4">
      <Notice>
        <b>Full</b>: see and change everything in that area. <b>Limited</b>: see
        their own and unassigned records, or read only, depending on the area.{" "}
        <b>No access</b>: the area is hidden and the server refuses it. Cells
        with a lock cannot be changed, so the owner can never be locked out.
      </Notice>
      {owner ? null : (
        <Notice tone="warning">Only the owner can change role access.</Notice>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={count ? "warning" : "neutral"}>
          {count
            ? `${count} change${count > 1 ? "s" : ""} from the defaults`
            : "All defaults"}
        </Badge>
        {owner ? (
          <>
            <Button
              variant="primary"
              disabled={!dirty}
              onClick={() => setConfirming("save")}
            >
              Save changes
            </Button>
            <Button
              variant="ghost"
              disabled={!dirty}
              onClick={() => setDraft(null)}
            >
              Discard
            </Button>
            <Button
              variant="outline"
              icon={RotateCcw}
              disabled={!count}
              onClick={() => setConfirming("reset")}
            >
              Back to defaults
            </Button>
          </>
        ) : null}
      </div>
      <div className="overflow-x-auto rounded-card bg-surface shadow-card">
        <table className="w-full min-w-[56rem] text-[0.875rem]">
          <caption className="sr-only">
            Access for each role, by area of the CRM
          </caption>
          <thead>
            <tr className="bg-page text-left">
              <th scope="col" className="px-3 py-2">
                Area
              </th>
              {data.roles.map((r) => (
                <th key={r} scope="col" className="px-2 py-2">
                  {roleLabels[r]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.modules.map((module) => {
              const [label, explains] = moduleLabels[module] ?? [module, ""];
              return (
                <tr key={module} className="border-t border-line align-top">
                  <th scope="row" className="px-3 py-2 text-left">
                    <span className="block font-semibold">{label}</span>
                    <span className="block font-normal text-ink-2">
                      {explains}
                    </span>
                  </th>
                  {data.roles.map((r) => {
                    const value = level(module, r);
                    const fixed = data.locked[module]?.includes(r);
                    const changed = value !== data.defaults[module]?.[r];
                    return (
                      <td key={r} className="px-2 py-2">
                        {fixed || !owner ? (
                          <span className="inline-flex items-center gap-1">
                            {fixed ? (
                              <Lock
                                className="size-3.5 text-ink-2"
                                aria-label="Cannot be changed"
                              />
                            ) : null}
                            <Badge tone={levelTone[value]}>
                              {levelLabels[value]}
                            </Badge>
                          </span>
                        ) : (
                          <select
                            aria-label={`${label}, ${roleLabels[r]}`}
                            value={value}
                            onChange={(e) =>
                              set(module, r, e.target.value as Access)
                            }
                            className={cn(
                              "control !min-h-9 !px-2 !py-1",
                              changed && "!border-gold !bg-warning-bg",
                            )}
                          >
                            {(["full", "limited", "none"] as Access[]).map(
                              (l) => (
                                <option key={l} value={l}>
                                  {levelLabels[l]}
                                </option>
                              ),
                            )}
                          </select>
                        )}
                        {changed ? (
                          <span className="mt-0.5 block text-[0.8125rem] text-ink-2">
                            Default:{" "}
                            {levelLabels[data.defaults[module]?.[r] ?? "none"]}
                          </span>
                        ) : null}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-[0.8125rem] text-ink-2">
        {isLive
          ? "Saved on the server and recorded in the audit log. People see the change the next time a page loads."
          : "Demonstration: changes are kept in this browser only. Switch role with the Demo data button to see the effect."}
      </p>
      <ConfirmDialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        title={
          confirming === "reset"
            ? "Go back to the defaults?"
            : "Save role access?"
        }
        text={
          confirming === "reset"
            ? "Every role gets the default access again."
            : "People in the changed roles gain or lose access straight away."
        }
        confirmLabel={confirming === "reset" ? "Back to defaults" : "Save"}
        reason
        onConfirm={(reason) =>
          save(confirming === "reset" ? {} : (draft ?? {}), reason)
        }
      />
    </div>
  );
}

// --- Connections and keys --------------------------------------------------------

interface Service {
  name: string;
  purpose: string;
  settings: string[];
  /** Needed for the CRM to run at all once online. */
  required?: boolean;
  where: string;
  note?: string;
  built?: boolean;
}

const services: Service[] = [
  {
    name: "Database",
    purpose: "Keeps every record permanently.",
    settings: ["DATABASE_URL"],
    required: true,
    where:
      "Supabase: Project settings, Database, connection string (session pooler).",
    note: "Empty means the built-in database, for one computer only.",
  },
  {
    name: "Sign-in security",
    purpose: "Protects sessions and second-factor secrets.",
    settings: ["JWT_SECRET", "ENCRYPTION_KEY"],
    required: true,
    where:
      "Make two long random texts (at least 32 characters each). Never reuse them elsewhere.",
    note: "Changing JWT_SECRET signs everyone out. Do not change ENCRYPTION_KEY once second factors are in use.",
  },
  {
    name: "File storage",
    purpose: "Keeps uploaded documents safely off the server.",
    settings: ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"],
    required: true,
    where:
      "Supabase: Project settings, API. Create a private bucket named crm-documents.",
    note: "Without it, files are kept on the server disk, which Render erases on every restart.",
  },
  {
    name: "WhatsApp",
    purpose: "Receives WhatsApp messages in the Inbox and sends replies.",
    settings: ["META_APP_SECRET", "META_VERIFY_TOKEN"],
    where:
      "Numbers, their keys and who uses each are added on the Messaging channels tab. The two settings above can be set there too.",
    built: true,
  },
  {
    name: "Facebook Messenger",
    purpose: "Receives page messages in the Inbox and sends replies.",
    settings: ["META_APP_SECRET", "META_VERIFY_TOKEN"],
    where:
      "Pages, their keys and who uses each are added on the Messaging channels tab.",
    built: true,
  },
  {
    name: "Instagram",
    purpose:
      "Receives Instagram direct messages in the Inbox and sends replies.",
    settings: ["META_APP_SECRET", "META_VERIFY_TOKEN"],
    where:
      "Accounts, their keys and who uses each are added on the Messaging channels tab. The account must be a professional one, linked to a Facebook Page.",
    built: true,
  },
  {
    name: "Email",
    purpose: "Sending invitations and reminders by email.",
    settings: ["EMAIL_API_KEY"],
    where: "Not built yet. Choose a provider first.",
    built: false,
  },
  {
    name: "Calendar",
    purpose: "Putting appointments in staff calendars.",
    settings: ["CALENDAR_API_KEY"],
    where: "Not built yet.",
    built: false,
  },
  {
    name: "AI assistant",
    purpose: "Chat summaries and suggested replies.",
    settings: ["AI_API_KEY"],
    where: "Not built yet.",
    built: false,
  },
  {
    name: "Accounting system",
    purpose: "Copying money records to the accounting software.",
    settings: ["ACCOUNTING_API_KEY"],
    where: "Not built yet.",
    built: false,
  },
];

function StateBadge({
  service,
  status,
}: {
  service: Service;
  status?: SystemStatus | null;
}) {
  if (service.built === false)
    return (
      <Badge tone="neutral">
        <CircleDashed className="size-3.5" aria-hidden /> Not built yet
      </Badge>
    );
  if (!status) return <Badge tone="neutral">Needs the server</Badge>;
  const present = service.settings.filter((s) => status.secrets[s]);
  if (present.length === service.settings.length)
    return (
      <Badge tone="success">
        <CheckCircle2 className="size-3.5" aria-hidden /> Set up
      </Badge>
    );
  return (
    <Badge tone={service.required ? "danger" : "warning"}>
      <CircleAlert className="size-3.5" aria-hidden />
      {present.length ? "Partly set up" : "Not set up"}
    </Badge>
  );
}

function useStatus() {
  return useQuery({
    queryKey: ["config", "status"],
    queryFn: () => crm.actions.systemStatus(),
  });
}

const webhookAddress = (status?: SystemStatus | null) => {
  if (!isLive || !status) return "https://<your-server>/api/v1/webhooks/meta";
  try {
    return `${new URL(env.apiBaseUrl).origin}${status.webhookPath}`;
  } catch {
    return status.webhookPath;
  }
};

function Connections() {
  const status = useStatus();
  return (
    <div className="space-y-4">
      <Notice>
        Server keys and passwords are <b>not typed on this page</b>. They are
        set where the server runs (on Render: the service&apos;s Environment
        page; on a computer: <code>backend/.env</code>), then the server is
        restarted. This page only shows whether each one is present. WhatsApp
        numbers and Facebook pages are the exception: add them, with their keys,
        on the <b>Messaging channels</b> tab.
      </Notice>
      {isLive ? null : (
        <Notice tone="info">
          Demonstration: there is no server, so nothing can be checked. The list
          still shows what each service needs.
        </Notice>
      )}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {services.map((service) => (
          <Card
            key={service.name}
            title={service.name}
            action={<StateBadge service={service} status={status.data} />}
          >
            <p>{service.purpose}</p>
            <p className="mt-2 text-[0.875rem] font-semibold">Settings</p>
            <ul className="mt-1 flex flex-wrap gap-1.5">
              {service.settings.map((name) => {
                const present = status.data?.secrets[name];
                return (
                  <li key={name}>
                    <code
                      className={cn(
                        "rounded-control px-1.5 py-0.5 text-[0.8125rem]",
                        present === true
                          ? "bg-success-bg text-success"
                          : present === false
                            ? "bg-warning-bg text-warning"
                            : "bg-page",
                      )}
                    >
                      {name}
                      {present === true
                        ? " ✓"
                        : present === false
                          ? " — missing"
                          : ""}
                    </code>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-[0.875rem] text-ink-2">
              <b>Where to get them:</b> {service.where}
            </p>
            {service.note ? (
              <p className="mt-1 text-[0.875rem] text-ink-2">{service.note}</p>
            ) : null}
            {service.name === "WhatsApp" ||
            service.name === "Facebook Messenger" ||
            service.name === "Instagram" ? (
              <p className="mt-2 text-[0.875rem]">
                <b>Webhook address for Meta:</b>{" "}
                <code className="break-all">{webhookAddress(status.data)}</code>
              </p>
            ) : null}
          </Card>
        ))}
      </div>
      <p className="text-[0.8125rem] text-ink-2">
        Step-by-step instructions: <code>backend/README.md</code> and the How to
        use guide, section &quot;Connecting outside services&quot;.
      </p>
    </div>
  );
}

// --- System ----------------------------------------------------------------------

function System() {
  const status = useStatus();
  const [health, setHealth] = useState<string>("");
  const check = async () => {
    setHealth("Checking…");
    try {
      const response = await fetch(`${env.apiBaseUrl}/health`);
      setHealth(
        response.ok
          ? "The server and database answer."
          : `The server answered ${response.status}.`,
      );
    } catch {
      setHealth("The server could not be reached.");
    }
  };
  const s = status.data;
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <Card title="How this copy is running">
        <DetailList
          items={[
            [
              "Data",
              isLive
                ? "Saved on the CRM server"
                : "Demonstration with sample data (nothing is saved)",
            ],
            [
              "Server address",
              isLive ? env.apiBaseUrl : "Not set (NEXT_PUBLIC_API_BASE_URL)",
            ],
            ["Server mode", s?.environment ?? "—"],
            ["Database", s?.database ?? "—"],
            [
              "Encrypted database connection",
              s ? (s.databaseSsl ? "Yes" : "No") : "—",
            ],
            [
              "Database updates on start",
              s ? (s.autoMigrate ? "Yes" : "No") : "—",
            ],
            ["File storage", s?.fileStorage ?? "—"],
            ["Main currency", s?.baseCurrency ?? "—"],
            [
              "Websites allowed to use the server",
              s?.allowedOrigins.join(", ") || "—",
            ],
          ]}
        />
        {isLive ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => void check()}>
              Check the server now
            </Button>
            <span role="status" className="text-[0.875rem]">
              {health}
            </span>
          </div>
        ) : null}
      </Card>
      <Card title="For technical staff">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            API documentation:{" "}
            {isLive && s?.apiDocumentation ? (
              <a
                className="font-semibold text-navy underline"
                href={`${new URL(env.apiBaseUrl).origin}/api/docs`}
                target="_blank"
                rel="noreferrer"
              >
                open
              </a>
            ) : (
              "switched off, or no server (SWAGGER_ENABLED)"
            )}
          </li>
          <li>
            Maintenance guide: <code>docs/maintenance-guide.md</code> in the
            project
          </li>
          <li>
            Every setting, with explanations: <code>backend/.env.example</code>
          </li>
          <li>
            Deploying and moving hosts: <code>backend/README.md</code>
          </li>
          <li>Meta messaging API version: {s?.graphVersion ?? "—"}</li>
        </ul>
      </Card>
    </div>
  );
}

// --- Page -------------------------------------------------------------------------

export function Configuration() {
  const integrations = useAccess("integrations");
  // A link such as /admin/configuration#channels opens that tab.
  const [tab, setTab] = useState("access");
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) setTab(id);
  }, []);
  const links: [string, string, string][] = [
    [
      "Lists, hours, templates, privacy",
      "/admin/settings",
      "Lead stages, destinations, services, business hours, message templates, consent and retention.",
    ],
    [
      "Team & access",
      "/admin/team",
      "Invite staff, change someone's role, suspend an account.",
    ],
    [
      "Visa requirements",
      "/clients/requirements",
      "The document checklist for each visa category.",
    ],
    [
      "Chatbot settings",
      "/chatbot",
      "What the website chatbot may say and when it hands over.",
    ],
    [
      "Knowledge base",
      "/knowledge",
      "The checked facts the chatbot and staff rely on.",
    ],
  ];
  return (
    <>
      <PageHeader
        title="Configuration"
        subtitle="Technical set-up: who may open what, connected services, website keys and how the system is running."
      />
      <Tabs
        value={tab}
        onChange={(id) => {
          setTab(id);
          window.history.replaceState(null, "", `#${id}`);
        }}
        items={[
          { id: "access", label: "Role access", content: <RoleAccess /> },
          ...(integrations !== "none"
            ? [
                {
                  id: "channels",
                  label: "Messaging channels",
                  content: <Channels />,
                },
                {
                  id: "ai",
                  label: "AI replies",
                  content: <AiReplies />,
                },
                {
                  id: "connections",
                  label: "Connections & keys",
                  content: <Connections />,
                },
                {
                  id: "website",
                  label: "Website API keys",
                  content: (
                    <div className="space-y-4">
                      <Notice>
                        Keys that let the public website and its chatbot send
                        enquiries into the CRM. A key is shown once, when made;
                        give it to the website developer privately.
                      </Notice>
                      <ApiAccess canManage={integrations === "full"} />
                    </div>
                  ),
                },
                { id: "system", label: "System", content: <System /> },
              ]
            : []),
          {
            id: "business",
            label: "Business settings",
            content: (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {links.map(([title, href, text]) => (
                  <Card key={href} title={title}>
                    <p className="text-ink-2">{text}</p>
                    <LinkButton href={href} className="mt-3">
                      Open
                    </LinkButton>
                  </Card>
                ))}
              </div>
            ),
          },
        ]}
      />
    </>
  );
}
