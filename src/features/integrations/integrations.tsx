"use client";
import { KeyRound, Plug } from "lucide-react";
import { useState } from "react";
import { Badge, ChannelLabel, StatusBadge } from "@/components/ui/badge";
import { Button, LinkButton } from "@/components/ui/button";
import {
  Card,
  DetailList,
  Notice,
  PageHeader,
  StatCard,
  StatGrid,
  Tabs,
} from "@/components/ui/card";
import { BarList } from "@/components/ui/charts";
import { type Column, DataTable } from "@/components/ui/data-table";
import { FormDialog } from "@/components/ui/form";
import { ConfirmDialog, Dialog, Drawer } from "@/components/ui/overlay";
import { DataState } from "@/components/ui/states";
import { withToast } from "@/components/ui/toast";
import { isLive } from "@/config/env";
import { channelLabels } from "@/config/lists";
import { useAction, useList, useSave } from "@/data";
import type {
  AnswerSample,
  ApiClient,
  Failure,
  IntegrationEvent,
} from "@/data/types";
import { useAccess } from "@/features/shared/lookups";
import { formatDate, formatDateTime } from "@/lib/format";

const scopes: [string, string][] = [
  ["lead:create", "create lead"],
  ["lead:search", "search"],
  ["lead:update", "update"],
  ["lead:read", "read permitted info"],
  ["lead:summary", "add summary"],
  ["lead:note", "add note"],
  ["followup:request", "follow-up request"],
  ["handoff:create", "handoff"],
  ["availability:read", "availability"],
  ["booking:write", "send website bookings"],
];
const scopeName = (id: string) => scopes.find(([s]) => s === id)?.[1] ?? id;

export function ApiAccess({ canManage }: { canManage: boolean }) {
  const clients = useList("apiClients");
  const save = useSave("apiClients");
  const [creating, setCreating] = useState(false);
  const { run } = useAction();
  const [key, setKey] = useState("");
  const [confirm, setConfirm] = useState<{
    client: ApiClient;
    action: "Rotate" | "Revoke";
  } | null>(null);
  const columns: Column<ApiClient>[] = [
    { id: "name", header: "Name", value: (c) => c.name },
    { id: "key", header: "Key (masked)", value: (c) => c.masked },
    {
      id: "scopes",
      header: "Scopes",
      value: (c) => c.scopes.map(scopeName).join(", "),
    },
    {
      id: "created",
      header: "Created",
      value: (c) => c.createdAt,
      cell: (c) => formatDate(c.createdAt),
    },
    {
      id: "used",
      header: "Last used",
      value: (c) => c.lastUsedAt ?? "",
      cell: (c) => formatDate(c.lastUsedAt),
    },
    {
      id: "status",
      header: "Status",
      value: (c) => c.status,
      cell: (c) => <StatusBadge status={c.status} />,
    },
  ];
  return (
    <>
      <Notice icon={KeyRound}>
        {isLive
          ? "The website sends its key from its server, never from browser code."
          : "Demonstration only. No real keys are generated or stored."}
      </Notice>
      {canManage ? (
        <Button variant="primary" onClick={() => setCreating(true)}>
          New key
        </Button>
      ) : null}
      <DataState queries={[clients]}>
        {(rows) => (
          <DataTable
            label="API clients"
            rows={rows}
            columns={columns}
            rowActions={
              canManage
                ? (c) => (
                    <span className="inline-flex gap-1">
                      <Button
                        size="sm"
                        disabled={c.status === "Revoked"}
                        onClick={() =>
                          setConfirm({ client: c, action: "Rotate" })
                        }
                      >
                        Rotate
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={c.status === "Revoked"}
                        onClick={() =>
                          setConfirm({ client: c, action: "Revoke" })
                        }
                      >
                        Revoke
                      </Button>
                    </span>
                  )
                : undefined
            }
          />
        )}
      </DataState>
      {creating ? (
        <FormDialog
          open
          onClose={() => setCreating(false)}
          title="New API client"
          submitLabel={isLive ? "Create key" : "Create demo key"}
          fields={[
            { name: "name", label: "Client name", full: true },
            { name: "scopes", label: "Scopes", type: "chips", options: scopes },
          ]}
          onSubmit={async (v) => {
            const result = await withToast(
              run((a) =>
                a.createApiClient(String(v.name), v.scopes as string[]),
              ),
              "Client created",
            );
            setKey(result.key);
          }}
        />
      ) : null}
      <Dialog
        open={!!key}
        onClose={() => setKey("")}
        title="Copy this key now"
        description={
          isLive ? "Shown once." : "Shown once. This is a fake value."
        }
      >
        <code className="block break-all rounded-card bg-neutral-bg p-3">
          {key}
        </code>
        <div className="mt-3 text-right">
          <Button variant="secondary" onClick={() => setKey("")}>
            Done
          </Button>
        </div>
      </Dialog>
      {confirm ? (
        <ConfirmDialog
          open
          onClose={() => setConfirm(null)}
          title={`${confirm.action} key`}
          text={`${confirm.client.name} will stop working with the current key.`}
          confirmLabel={confirm.action}
          danger
          reason
          confirmWord={confirm.action === "Revoke" ? "REVOKE" : undefined}
          onConfirm={async () => {
            const { client, action } = confirm;
            if (action === "Revoke")
              await withToast(
                save.mutateAsync({
                  id: client.id,
                  patch: { status: "Revoked" },
                }),
                "Key revoked",
              );
            else
              setKey(
                (
                  await withToast(
                    run((a) => a.rotateApiClient(client)),
                    "Key rotated",
                  )
                ).key,
              );
          }}
        />
      ) : null}
    </>
  );
}

export function Integrations() {
  const connections = useList("connections");
  const events = useList("events");
  const failures = useList("failures");
  const conversations = useList("conversations");
  const handoffs = useList("handoffs");
  const answers = useList("answers");
  const saveFailure = useSave("failures");
  const saveAnswer = useSave("answers");
  const access = useAccess("integrations");
  const full = access === "full";
  const [openId, setOpenId] = useState("");

  const eventColumns: Column<IntegrationEvent>[] = [
    { id: "op", header: "Operation", value: (e) => e.operation, filter: true },
    {
      id: "time",
      header: "Time",
      value: (e) => e.at,
      cell: (e) => formatDateTime(e.at),
    },
    {
      id: "source",
      header: "Source",
      value: (e) => channelLabels[e.source],
      cell: (e) => <ChannelLabel channel={e.source} />,
      filter: true,
    },
    {
      id: "result",
      header: "Result",
      value: (e) => e.result,
      cell: (e) => <StatusBadge status={e.result} />,
      filter: true,
    },
    { id: "lead", header: "Lead", value: (e) => e.leadId ?? "" },
    {
      id: "ref",
      header: "Idempotency reference",
      value: (e) => e.idempotencyRef,
    },
    {
      id: "duration",
      header: "Duration (ms)",
      value: (e) => e.durationMs,
      align: "right",
    },
  ];
  const failureColumns: Column<Failure>[] = [
    { id: "reason", header: "Reason", value: (f) => f.reason },
    {
      id: "attempts",
      header: "Attempts",
      value: (f) => f.attempts,
      align: "right",
    },
    {
      id: "first",
      header: "First seen",
      value: (f) => f.firstSeen,
      cell: (f) => formatDateTime(f.firstSeen),
    },
    {
      id: "last",
      header: "Last seen",
      value: (f) => f.lastSeen,
      cell: (f) => formatDateTime(f.lastSeen),
    },
    {
      id: "state",
      header: "State",
      value: (f) => f.state,
      cell: (f) => <StatusBadge status={f.state} />,
    },
  ];
  const act = (f: Failure, patch: Partial<Failure>, message: string) =>
    void withToast(saveFailure.mutateAsync({ id: f.id, patch }), message).catch(
      () => {},
    );

  const failureTab = (
    <>
      <Notice>
        Items still queued on the website appear only if the website reports
        them.
      </Notice>
      <DataState queries={[failures]}>
        {(rows) => (
          <DataTable
            label="failures"
            rows={rows}
            columns={failureColumns}
            empty="No failures."
            rowActions={(f) => {
              const closed = f.state === "Resolved" || f.state === "Discarded";
              return (
                <span className="inline-flex flex-wrap justify-end gap-1">
                  <Button
                    size="sm"
                    disabled={closed}
                    onClick={() =>
                      act(
                        f,
                        {
                          attempts: f.attempts + 1,
                          state: "Pending",
                          lastSeen: new Date().toISOString(),
                        },
                        "Retry queued",
                      )
                    }
                  >
                    Retry
                  </Button>
                  <Button
                    size="sm"
                    disabled={closed}
                    onClick={() => act(f, { state: "Resolved" }, "Resolved")}
                  >
                    Resolve
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={closed}
                    onClick={() => act(f, { state: "Discarded" }, "Discarded")}
                  >
                    Discard
                  </Button>
                </span>
              );
            }}
          />
        )}
      </DataState>
    </>
  );

  return (
    <>
      <PageHeader
        title="Integrations & logs"
        subtitle="How each connection is running, its activity and failures, and the website's API keys."
      />
      <div className="mb-4">
        <Notice
          icon={Plug}
          action={
            <LinkButton href="/admin/configuration#channels" size="sm">
              Open
            </LinkButton>
          }
        >
          WhatsApp numbers, Facebook pages and Instagram accounts, their keys
          and who uses each, are set up under{" "}
          <b>Configuration → Messaging channels</b>.
        </Notice>
      </div>
      {full ? (
        <Tabs
          items={[
            {
              id: "health",
              label: "Health",
              content: (
                <DataState queries={[connections]}>
                  {(rows) => (
                    <div className="grid grid-cols-1 gap-4 xs:grid-cols-2 xl:grid-cols-3">
                      {rows.map((c) => (
                        <Card
                          key={c.id}
                          title={
                            <span className="flex items-center gap-2">
                              <Plug className="size-4" aria-hidden />
                              {c.name}
                            </span>
                          }
                          action={<StatusBadge status={c.status} />}
                        >
                          <DetailList
                            items={[
                              ["Last event", formatDateTime(c.lastEventAt)],
                              [
                                "Error count",
                                c.status === "Not configured"
                                  ? "—"
                                  : String(c.errors),
                              ],
                            ]}
                          />
                        </Card>
                      ))}
                    </div>
                  )}
                </DataState>
              ),
            },
            {
              id: "api",
              label: "API access",
              content: <ApiAccess canManage={full} />,
            },
            {
              id: "activity",
              label: "Activity",
              content: (
                <DataState queries={[events]}>
                  {(rows) => {
                    const e = rows.find((r) => r.id === openId);
                    return (
                      <>
                        <DataTable
                          label="requests"
                          rows={rows}
                          columns={eventColumns}
                          onOpen={(r) => setOpenId(r.id)}
                        />
                        {e ? (
                          <Drawer
                            open
                            onClose={() => setOpenId("")}
                            title={e.operation}
                            description={e.idempotencyRef}
                          >
                            <StatusBadge status={e.result} />
                            {e.error ? (
                              <p className="mt-2 text-danger">{e.error}</p>
                            ) : null}
                            <h3 className="mt-3 font-bold">
                              Redacted payload preview
                            </h3>
                            <pre className="overflow-x-auto rounded-card bg-neutral-bg p-3 text-[0.8125rem]">
                              {JSON.stringify(
                                {
                                  operation: e.operation,
                                  channel: e.source,
                                  name: "[redacted]",
                                  phone: "[redacted]",
                                  leadId: e.leadId,
                                },
                                null,
                                2,
                              )}
                            </pre>
                          </Drawer>
                        ) : null}
                      </>
                    );
                  }}
                </DataState>
              ),
            },
            { id: "failures", label: "Failures", content: failureTab },
            {
              id: "usage",
              label: "Chatbot usage",
              content: (
                <DataState queries={[conversations, handoffs]}>
                  {(convs, hos) => (
                    <>
                      <StatGrid>
                        <StatCard
                          label="Conversations (demo)"
                          value={convs.length || undefined}
                        />
                        <StatCard
                          label="Handoffs (demo)"
                          value={hos.length || undefined}
                          hint={
                            convs.length
                              ? `of ${convs.length} conversations, all time`
                              : undefined
                          }
                        />
                        <StatCard label="Unanswered questions" />
                        <StatCard label="Abstentions, flags and errors" />
                      </StatGrid>
                      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                        <Card title="By channel">
                          <BarList
                            label="Conversations by channel"
                            data={[
                              "web_chat",
                              "whatsapp",
                              "messenger",
                              "instagram",
                            ].map((c) => ({
                              label: channelLabels[c as "web_chat"],
                              value: convs.filter((x) => x.channel === c)
                                .length,
                            }))}
                          />
                        </Card>
                        <Card title="By language">
                          <p className="text-ink-2">— Not reported yet.</p>
                        </Card>
                      </div>
                    </>
                  )}
                </DataState>
              ),
            },
            {
              id: "review",
              label: "Answer review",
              content: (
                <DataState queries={[answers]}>
                  {(rows: AnswerSample[]) => (
                    <ul className="space-y-3">
                      {rows.map((a) => (
                        <li key={a.id}>
                          <Card
                            title={a.question}
                            action={
                              a.rating ? (
                                <Badge tone="info">{a.rating}</Badge>
                              ) : (
                                <Badge>Not rated</Badge>
                              )
                            }
                          >
                            <p className="rounded-card bg-ai-bg p-3">
                              {a.answer}
                            </p>
                            <form
                              className="mt-3 flex flex-wrap items-end gap-2"
                              onSubmit={(e) => {
                                e.preventDefault();
                                const data = new FormData(e.currentTarget);
                                void withToast(
                                  saveAnswer.mutateAsync({
                                    id: a.id,
                                    patch: {
                                      rating: String(data.get("rating")),
                                      comment: String(data.get("comment")),
                                    },
                                  }),
                                  "Review saved",
                                ).catch(() => {});
                              }}
                            >
                              <label className="text-[0.875rem] font-semibold">
                                Rating
                                <select
                                  name="rating"
                                  required
                                  defaultValue={a.rating ?? ""}
                                  className="control mt-1"
                                >
                                  <option value="">Select…</option>
                                  {[
                                    "Correct",
                                    "Unsupported",
                                    "Wrong source",
                                    "Should have escalated",
                                  ].map((r) => (
                                    <option key={r}>{r}</option>
                                  ))}
                                </select>
                              </label>
                              <label className="min-w-48 flex-1 text-[0.875rem] font-semibold">
                                Reviewer comment
                                <input
                                  name="comment"
                                  defaultValue={a.comment}
                                  className="control mt-1"
                                />
                              </label>
                              <Button type="submit" variant="secondary">
                                Save review
                              </Button>
                            </form>
                          </Card>
                        </li>
                      ))}
                    </ul>
                  )}
                </DataState>
              ),
            },
          ]}
        />
      ) : (
        <>
          <Notice>Your role sees failed submissions only.</Notice>
          {failureTab}
        </>
      )}
    </>
  );
}
