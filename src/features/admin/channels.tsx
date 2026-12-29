"use client";
/**
 * WhatsApp numbers, Facebook pages and Instagram accounts: add them with their access keys and
 * choose which staff use each one. Keys are sent once to the server, stored
 * encrypted there, and never shown again.
 */
import { useQuery } from "@tanstack/react-query";
import {
  KeyRound,
  MessageCircle,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Settings2,
  Users,
} from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, Notice } from "@/components/ui/card";
import { FormDialog } from "@/components/ui/form";
import { ConfirmDialog } from "@/components/ui/overlay";
import { toast, withToast } from "@/components/ui/toast";
import { env, isLive } from "@/config/env";
import { crm, useList } from "@/data";
import { usePreferences } from "@/data/preferences";
import type {
  ChannelAccount,
  ChannelsView,
  MetaValueSource,
} from "@/data/types";
import { formatDate } from "@/lib/format";

const kinds = {
  whatsapp: {
    title: "WhatsApp numbers",
    one: "WhatsApp number",
    idLabel: "Phone number ID",
    idHelp:
      "Meta developer app → WhatsApp → API Setup. A long number, not the phone number itself.",
    keyHelp:
      "A permanent System User access token with the whatsapp_business_messaging and whatsapp_business_management permissions (Meta Business settings → System users).",
  },
  messenger: {
    title: "Facebook pages",
    one: "Facebook page",
    idLabel: "Page ID",
    idHelp:
      "Facebook page → About → Page transparency, or Meta developer app → Messenger → API Setup.",
    keyHelp:
      "This page's own Page access token, with the pages_messaging and pages_manage_metadata permissions. A System User token does not work here.",
  },
  instagram: {
    title: "Instagram accounts",
    one: "Instagram account",
    idLabel: "Instagram account ID",
    idHelp:
      "The ID of the professional (business or creator) account, not the @name. Meta developer app → Instagram messaging settings, or Meta Business settings → Accounts → Instagram accounts.",
    keyHelp:
      "The access token of the Facebook Page linked to this Instagram account, with the instagram_basic, instagram_manage_messages and pages_manage_metadata permissions.",
  },
} as const;

const examples = {
  whatsapp: "For example: Student desk WhatsApp.",
  messenger: "For example: ICE Global Facebook page.",
  instagram: "For example: ICE Global Instagram.",
};

/** Only the owner and system administrator change numbers, keys and staff. */
const manages = (role: string) => role === "owner" || role === "sysadmin";

const sourceText: Record<MetaValueSource, string> = {
  server: "Set in the server settings",
  saved: "Saved",
  missing: "Not set yet",
};

function webhookAddress(path: string) {
  if (!isLive) return "https://<your-server>/api/v1/webhooks/meta";
  try {
    return `${new URL(env.apiBaseUrl).origin}${path}`;
  } catch {
    return path;
  }
}

function useInboxStaff() {
  const users = useList("users").data ?? [];
  const eligible = users.filter(
    (u) =>
      u.status === "Active" && ["owner", "ops", "counsellor"].includes(u.role),
  );
  const nameOf = (id: string) =>
    users.find((u) => u.id === id)?.name ?? "Former staff member";
  return {
    options: eligible.map((u): [string, string] => [u.id, u.name]),
    nameOf,
  };
}

function MetaApp({
  meta,
  canManage,
}: {
  meta: ChannelsView["meta"];
  canManage: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const address = webhookAddress(meta.webhookPath);
  const ready = meta.appSecret !== "missing" && meta.verifyToken !== "missing";
  return (
    <Card
      title="Meta app (one for all numbers and pages)"
      action={
        canManage &&
        (meta.appSecret !== "server" || meta.verifyToken !== "server") ? (
          <Button size="sm" icon={Settings2} onClick={() => setEditing(true)}>
            Enter app values
          </Button>
        ) : null
      }
    >
      {ready ? null : (
        <div className="mb-3">
          <Notice tone="warning">
            Messages cannot arrive until the app secret and verify token are
            set.
          </Notice>
        </div>
      )}
      <dl className="grid gap-x-6 gap-y-2 text-xs md:grid-cols-3">
        <div className="md:col-span-3">
          <dt className="text-ink-2">Webhook address to give Meta</dt>
          <dd className="flex flex-wrap items-center gap-2">
            <code className="break-all">{address}</code>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                void navigator.clipboard
                  .writeText(address)
                  .then(() => toast("Address copied"))
              }
            >
              Copy
            </Button>
          </dd>
        </div>
        <div>
          <dt className="text-ink-2">App secret</dt>
          <dd>
            <Badge tone={meta.appSecret === "missing" ? "warning" : "success"}>
              {sourceText[meta.appSecret]}
            </Badge>
          </dd>
        </div>
        <div>
          <dt className="text-ink-2">Verify token</dt>
          <dd>
            <Badge
              tone={meta.verifyToken === "missing" ? "warning" : "success"}
            >
              {sourceText[meta.verifyToken]}
            </Badge>
          </dd>
        </div>
        <div className="text-ink-2">
          Subscribe the webhook to <b>messages</b> (WhatsApp);{" "}
          <b>
            messages, messaging_postbacks, message_echoes, message_deliveries,
            message_reads
          </b>{" "}
          (Messenger); and <b>messages, messaging_seen</b> (Instagram).
        </div>
      </dl>
      {editing ? (
        <FormDialog
          open
          onClose={() => setEditing(false)}
          title="Meta app values"
          description="Leave a box empty to keep what is saved. Values are stored encrypted and never shown again."
          submitLabel="Save"
          initial={{ appSecret: "", verifyToken: "" }}
          fields={[
            ...(meta.appSecret === "server"
              ? []
              : [
                  {
                    name: "appSecret",
                    label: "App secret",
                    type: "password" as const,
                    existing: true,
                    optional: true,
                    helper: "Meta developer app → App settings → Basic.",
                  },
                ]),
            ...(meta.verifyToken === "server"
              ? []
              : [
                  {
                    name: "verifyToken",
                    label: "Verify token",
                    type: "password" as const,
                    existing: true,
                    optional: true,
                    helper:
                      "Any long text you invent (at least 16 characters). Type the same text in Meta's webhook settings.",
                  },
                ]),
          ]}
          validate={(v): Record<string, string> => {
            const errors: Record<string, string> = {};
            for (const key of ["appSecret", "verifyToken"])
              if (v[key] && String(v[key]).length < 16)
                errors[key] = "At least 16 characters";
            if (!v.appSecret && !v.verifyToken)
              errors.appSecret = "Enter at least one value";
            return errors;
          }}
          onSubmit={async (v) => {
            await withToast(
              crm.actions.saveMetaApp({
                appSecret: String(v.appSecret ?? "") || undefined,
                verifyToken: String(v.verifyToken ?? "") || undefined,
              }),
              "Meta app values saved",
            );
            setEditing(false);
          }}
        />
      ) : null}
    </Card>
  );
}

function AccountRow({
  account,
  canManage,
  nameOf,
  onEdit,
  onToggle,
  onCheck,
}: {
  account: ChannelAccount;
  canManage: boolean;
  nameOf: (id: string) => string;
  onEdit: (what: "staff" | "key" | "name") => void;
  onToggle: () => void;
  onCheck: () => void;
}) {
  return (
    <li className="space-y-2 py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold">
            {account.name}{" "}
            <Badge tone={account.status === "Active" ? "success" : "neutral"}>
              {account.status === "Active" ? "On" : "Paused"}
            </Badge>
          </p>
          <p className="text-xs text-ink-2">
            {account.display ?? "Not checked with Meta yet"} · ID{" "}
            {account.externalId} · Key {account.tokenHint}
            {account.checkedAt
              ? ` · Checked ${formatDate(account.checkedAt)}`
              : ""}
          </p>
        </div>
        {canManage ? (
          <span className="flex flex-wrap gap-1.5">
            <Button size="sm" icon={Users} onClick={() => onEdit("staff")}>
              Choose staff
            </Button>
            <Button size="sm" icon={KeyRound} onClick={() => onEdit("key")}>
              Replace key
            </Button>
            <Button
              size="sm"
              variant="ghost"
              icon={RefreshCw}
              onClick={onCheck}
            >
              Check
            </Button>
            <Button
              size="sm"
              variant="ghost"
              icon={account.status === "Active" ? Pause : Play}
              onClick={onToggle}
            >
              {account.status === "Active" ? "Pause" : "Turn on"}
            </Button>
          </span>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-ink-2">Used by:</span>
        {account.memberIds.length ? (
          account.memberIds.map((id) => <Badge key={id}>{nameOf(id)}</Badge>)
        ) : (
          <span className="text-ink-2">
            Nobody yet: only the owner and operations see its messages.
          </span>
        )}
      </div>
    </li>
  );
}

export function Channels() {
  const { role } = usePreferences();
  const canManage = manages(role);
  const view = useQuery({
    queryKey: ["config", "channels"],
    queryFn: () => crm.actions.channels(),
  });
  const staff = useInboxStaff();
  const [adding, setAdding] = useState<ChannelAccount["channel"] | null>(null);
  const [editing, setEditing] = useState<{
    account: ChannelAccount;
    what: "staff" | "key" | "name";
  } | null>(null);
  const [pausing, setPausing] = useState<ChannelAccount | null>(null);
  const refresh = () => void view.refetch();

  const run = async (work: Promise<unknown>, done: string) => {
    await withToast(work, done);
    refresh();
  };

  if (view.isError)
    return (
      <Notice tone="danger">
        {view.error instanceof Error
          ? view.error.message
          : "Numbers and pages could not be loaded."}
      </Notice>
    );
  if (!view.data)
    return (
      <p className="py-6 text-ink-2" role="status">
        Loading…
      </p>
    );

  const { meta, accounts } = view.data;
  return (
    <div className="space-y-4">
      <Notice icon={MessageCircle}>
        Add each WhatsApp number, Facebook page and Instagram account the
        company uses, then choose who works on it. Counsellors see and answer
        only the conversations on their own numbers and pages; the owner and
        operations see all of them.
        {isLive
          ? " Access keys are sent to the server once, stored encrypted and never shown again."
          : " Demonstration: keys are not kept and nothing is checked with Meta."}
      </Notice>

      <MetaApp meta={meta} canManage={canManage} />

      {(["whatsapp", "messenger", "instagram"] as const).map((kind) => {
        const list = accounts.filter((a) => a.channel === kind);
        return (
          <Card
            key={kind}
            title={`${kinds[kind].title} (${list.length})`}
            action={
              canManage ? (
                <Button
                  size="sm"
                  variant="primary"
                  icon={Plus}
                  onClick={() => setAdding(kind)}
                >
                  Add {kinds[kind].one}
                </Button>
              ) : null
            }
          >
            {list.length ? (
              <ul className="divide-y divide-line">
                {list.map((account) => (
                  <AccountRow
                    key={account.id}
                    account={account}
                    canManage={canManage}
                    nameOf={staff.nameOf}
                    onEdit={(what) => setEditing({ account, what })}
                    onToggle={() =>
                      account.status === "Active"
                        ? setPausing(account)
                        : void run(
                            crm.actions.updateChannel(account.id, {
                              status: "Active",
                            }),
                            `${account.name} turned on`,
                          ).catch(() => {})
                    }
                    onCheck={() =>
                      void run(
                        crm.actions.checkChannel(account.id),
                        "Meta accepted the key",
                      ).catch(() => {})
                    }
                  />
                ))}
              </ul>
            ) : (
              <p className="text-ink-2">
                None added yet.
                {canManage
                  ? ` Click Add ${kinds[kind].one}.`
                  : " The owner or system administrator adds them."}
              </p>
            )}
          </Card>
        );
      })}

      {adding ? (
        <FormDialog
          open
          onClose={() => setAdding(null)}
          title={`Add ${kinds[adding].one}`}
          description="The ID and key are checked with Meta before anything is saved."
          submitLabel="Check and add"
          initial={{
            name: "",
            externalId: "",
            businessAccountId: "",
            token: "",
            memberIds: [],
          }}
          fields={[
            {
              name: "name",
              label: "Name staff will see",
              helper: examples[adding],
            },
            {
              name: "externalId",
              label: kinds[adding].idLabel,
              helper: kinds[adding].idHelp,
            },
            ...(adding === "whatsapp"
              ? [
                  {
                    name: "businessAccountId",
                    label: "WhatsApp Business Account ID",
                    helper:
                      "On the same API Setup page, beside the Phone number ID. Needed for messages to arrive.",
                    full: true,
                  },
                ]
              : []),
            {
              name: "token",
              label: "Access key (token)",
              type: "password",
              existing: true,
              helper: kinds[adding].keyHelp,
              full: true,
            },
            {
              name: "memberIds",
              label: "Staff who use it",
              type: "chips",
              options: staff.options,
              optional: true,
              full: true,
            },
          ]}
          validate={(v): Record<string, string> => {
            const errors: Record<string, string> = {};
            if (v.externalId && !/^\d{1,30}$/.test(String(v.externalId)))
              errors.externalId = "Digits only, as Meta shows it";
            if (
              v.businessAccountId &&
              !/^\d{1,30}$/.test(String(v.businessAccountId))
            )
              errors.businessAccountId = "Digits only, as Meta shows it";
            if (v.token && String(v.token).trim().length < 20)
              errors.token = "This looks too short for a Meta access key";
            return errors;
          }}
          onSubmit={async (v) => {
            await run(
              crm.actions.addChannel({
                channel: adding,
                name: String(v.name),
                externalId: String(v.externalId).trim(),
                businessAccountId:
                  String(v.businessAccountId ?? "").trim() || undefined,
                token: String(v.token).trim(),
                memberIds: (v.memberIds as string[]) ?? [],
              }),
              `${kinds[adding].one} added`,
            );
            setAdding(null);
          }}
        />
      ) : null}

      {editing?.what === "staff" ? (
        <FormDialog
          open
          onClose={() => setEditing(null)}
          title={`Who uses ${editing.account.name}`}
          description="They see and answer its conversations. Anyone you untick stops seeing them at once."
          submitLabel="Save"
          initial={{ memberIds: editing.account.memberIds }}
          fields={[
            {
              name: "memberIds",
              label: "Staff",
              type: "chips",
              options: staff.options,
              optional: true,
              full: true,
            },
          ]}
          onSubmit={async (v) => {
            await run(
              crm.actions.updateChannel(editing.account.id, {
                memberIds: (v.memberIds as string[]) ?? [],
              }),
              "Staff saved",
            );
            setEditing(null);
          }}
        />
      ) : null}

      {editing?.what === "key" ? (
        <FormDialog
          open
          onClose={() => setEditing(null)}
          title={`Replace the key for ${editing.account.name}`}
          description="Use this when Meta's key has expired or was changed. The new key is checked with Meta first."
          submitLabel="Check and save"
          initial={{ token: "" }}
          fields={[
            {
              name: "token",
              label: "New access key (token)",
              type: "password",
              existing: true,
              helper: kinds[editing.account.channel].keyHelp,
              full: true,
            },
          ]}
          validate={(v): Record<string, string> =>
            v.token && String(v.token).trim().length < 20
              ? { token: "This looks too short for a Meta access key" }
              : {}
          }
          onSubmit={async (v) => {
            await run(
              crm.actions.updateChannel(editing.account.id, {
                token: String(v.token).trim(),
              }),
              "Key replaced",
            );
            setEditing(null);
          }}
        />
      ) : null}

      <ConfirmDialog
        open={!!pausing}
        onClose={() => setPausing(null)}
        title={`Pause ${pausing?.name ?? ""}?`}
        text="New messages to it are not saved while it is paused, and replies from it are not sent. Turn it back on at any time."
        confirmLabel="Pause"
        danger
        onConfirm={() =>
          pausing
            ? run(
                crm.actions.updateChannel(pausing.id, { status: "Paused" }),
                `${pausing.name} paused`,
              )
            : undefined
        }
      />
    </div>
  );
}
