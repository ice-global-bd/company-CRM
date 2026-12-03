"use client";
import {
  CalendarPlus,
  ListPlus,
  MessageSquare,
  StickyNote,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  Avatar,
  ChannelLabel,
  ConsentBadge,
  OriginBadge,
  StageBadge,
  StatusBadge,
} from "@/components/ui/badge";
import { Button, LinkButton } from "@/components/ui/button";
import {
  Card,
  DetailList,
  Notice,
  PageHeader,
  Tabs,
  Timeline,
} from "@/components/ui/card";
import { FormDialog } from "@/components/ui/form";
import { ConfirmDialog, Menu } from "@/components/ui/overlay";
import {
  DataState,
  EmptyState,
  NotFoundState,
  PermissionDenied,
} from "@/components/ui/states";
import { toast, withToast } from "@/components/ui/toast";
import { channelLabels, leadStages } from "@/config/lists";
import { useList, useSave } from "@/data";
import type { Field, Lead } from "@/data/types";
import { AppointmentDialog } from "@/features/appointments/appointment-dialog";
import { AssessmentCard } from "@/features/inbox/ai-cards";
import { useAccess, useScopedLeads, useStaff } from "@/features/shared/lookups";
import { TaskDialog } from "@/features/tasks/task-dialogs";
import {
  cn,
  dayKey,
  fromDhakaInput,
  formatDate,
  formatDateTime,
  formatMoney,
  maskEmail,
} from "@/lib/format";
import { LeadDialog } from "./lead-dialog";
import { StudyProfileDialog, WorkProfileDialog } from "./profile-dialog";
import { RevealPhone } from "./lead-workspace";
import { useStageChange } from "./use-stage-change";

function NoteDialog({
  leadId,
  onClose,
}: {
  leadId: string;
  onClose: () => void;
}) {
  const save = useSave("notes");
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Add private note"
      submitLabel="Add note"
      fields={[{ name: "text", label: "Note", type: "textarea" }]}
      onSubmit={async (v) => {
        await withToast(
          save.mutateAsync({
            create: {
              leadId,
              text: String(v.text),
              author: "You",
              at: new Date().toISOString(),
            },
          }),
          "Note added",
        );
      }}
    />
  );
}

function CounsellingDialog({
  leadId,
  onClose,
}: {
  leadId: string;
  onClose: () => void;
}) {
  const save = useSave("activities");
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Record counselling session"
      submitLabel="Add record"
      fields={[
        { name: "at", label: "Session date and time", type: "datetime" },
        { name: "text", label: "What was discussed", type: "textarea" },
      ]}
      onSubmit={async (v) => {
        await withToast(
          save.mutateAsync({
            create: {
              leadId,
              kind: "counselling",
              text: String(v.text),
              actor: "You",
              at: fromDhakaInput(String(v.at)),
            },
          }),
          "Counselling record added",
        );
      }}
    />
  );
}

function RevealEmail({ email }: { email?: string }) {
  const [shown, setShown] = useState(false);
  if (!email) return <>Not provided</>;
  return (
    <span className="break-all">
      {shown ? email : maskEmail(email)}{" "}
      <button
        type="button"
        className="cursor-pointer text-xs font-semibold text-navy underline"
        onClick={() => setShown(!shown)}
      >
        {shown ? "Hide" : "Reveal"}
      </button>
    </span>
  );
}

function ProfileValue({
  field,
  format,
}: {
  field?: Field<unknown>;
  format?: (v: never) => string;
}) {
  if (!field || field.value === null || field.value === undefined)
    return <span className="text-ink-2">Not provided</span>;
  const value = field.value;
  const text = format
    ? format(value as never)
    : Array.isArray(value)
      ? value.join(", ")
      : String(value);
  return (
    <span className="flex flex-wrap items-center gap-2">
      {text}
      <OriginBadge origin={field.origin} />
    </span>
  );
}

function ProfileTab({ lead }: { lead: Lead }) {
  const [editing, setEditing] = useState(false);
  const study = useList("studyProfiles");
  const work = useList("workProfiles");
  const docs = useList("documents");
  return (
    <DataState queries={[study, work, docs]}>
      {(studies, works, documents) => {
        const cv = documents.find(
          (d) => d.leadId === lead.id && d.category === "CV",
        );
        const personal: [string, React.ReactNode][] = [
          ["Full name", lead.fullName],
          ["Phone", <RevealPhone key="p" phone={lead.phone} />],
          ["Email", <RevealEmail key="e" email={lead.email} />],
        ];
        if (lead.type === "work") {
          const p = works.find((w) => w.id === lead.id);
          return (
            <>
              <Button onClick={() => setEditing(true)}>
                Edit work profile
              </Button>
              {editing ? (
                <WorkProfileDialog
                  leadId={lead.id}
                  profile={p}
                  onClose={() => setEditing(false)}
                />
              ) : null}
              <Card title="Personal information">
                <DetailList
                  items={[...personal, ["Preferred country", lead.destination]]}
                />
              </Card>
              <Card title="Occupation and skills">
                <DetailList
                  items={[
                    [
                      "Occupation",
                      <ProfileValue key="o" field={p?.occupation} />,
                    ],
                    [
                      "Preferred job or industry",
                      <ProfileValue key="i" field={p?.preferredIndustry} />,
                    ],
                    [
                      "Educational qualifications",
                      <ProfileValue key="e" field={p?.education} />,
                    ],
                    ["Skills", <ProfileValue key="s" field={p?.skills} />],
                    [
                      "Work experience",
                      <ProfileValue
                        key="x"
                        field={p?.experience}
                        format={(
                          list: {
                            role: string;
                            employer?: string;
                            months?: number;
                          }[],
                        ) =>
                          list
                            .map(
                              (e) =>
                                `${e.role}${e.employer ? `, ${e.employer}` : ""}${e.months ? ` (${e.months} months)` : ""}`,
                            )
                            .join("; ")
                        }
                      />,
                    ],
                    [
                      "CV",
                      cv ? (
                        <Link
                          key="cv"
                          href={`/documents/${cv.id}`}
                          className="font-semibold text-navy underline"
                        >
                          {cv.name}
                        </Link>
                      ) : (
                        "Not provided"
                      ),
                    ],
                  ]}
                />
              </Card>
            </>
          );
        }
        const p = studies.find((s) => s.id === lead.id);
        return (
          <>
            <Button onClick={() => setEditing(true)}>Edit study profile</Button>
            {editing ? (
              <StudyProfileDialog
                leadId={lead.id}
                profile={p}
                onClose={() => setEditing(false)}
              />
            ) : null}
            <Card title="Personal information">
              <DetailList items={personal} />
            </Card>
            <Card title="1. Goal">
              <DetailList
                items={[
                  ["Preferred destination", lead.destination],
                  [
                    "Preferred university",
                    <ProfileValue key="u" field={p?.university} />,
                  ],
                  [
                    "Preferred subject or programme",
                    <ProfileValue key="s" field={p?.subject} />,
                  ],
                ]}
              />
            </Card>
            <Card title="2. Academic background">
              <DetailList
                items={[
                  [
                    "Academic qualification",
                    <ProfileValue key="q" field={p?.qualification} />,
                  ],
                  [
                    "Educational institution",
                    <ProfileValue key="i" field={p?.institution} />,
                  ],
                  [
                    "Passing year",
                    <ProfileValue key="y" field={p?.passingYear} />,
                  ],
                  [
                    "CGPA or grades",
                    <ProfileValue
                      key="g"
                      field={p?.grade}
                      format={(g: { score: number; scale: number }) =>
                        `${g.score.toFixed(2)} out of ${g.scale}`
                      }
                    />,
                  ],
                ]}
              />
            </Card>
            <Card title="3. English test">
              <DetailList
                items={[
                  [
                    "IELTS / PTE score",
                    <ProfileValue
                      key="t"
                      field={p?.languageTest}
                      format={(t: { test: string; score?: number }) =>
                        t.test === "none"
                          ? "No test yet"
                          : `${t.test} ${t.score ?? ""}`
                      }
                    />,
                  ],
                ]}
              />
            </Card>
            <Card title="4. Budget and timing">
              <DetailList
                items={[
                  ["Intended intake", lead.intake],
                  [
                    "Approximate budget",
                    <ProfileValue
                      key="b"
                      field={p?.budget}
                      format={formatMoney}
                    />,
                  ],
                  [
                    "Financial sponsor",
                    <ProfileValue key="s" field={p?.sponsor} />,
                  ],
                  [
                    "Bank statement availability",
                    <ProfileValue
                      key="a"
                      field={p?.bankStatementAvailable}
                      format={(v: string) =>
                        ({ yes: "Yes", no: "No", not_sure: "Not sure" })[v] ?? v
                      }
                    />,
                  ],
                ]}
              />
            </Card>
          </>
        );
      }}
    </DataState>
  );
}

function ConsentTab({ lead }: { lead: Lead }) {
  const [action, setAction] = useState("");
  const c = lead.consent;
  return (
    <>
      {c.status !== "Given" ? (
        <Notice tone="danger">Do not contact for marketing.</Notice>
      ) : null}
      <Card title="Consent record" action={<ConsentBadge consent={c} />}>
        <DetailList
          items={[
            ["Notice version", c.noticeVersion],
            ["Consent time", c.at ? formatDateTime(c.at) : undefined],
            ["Purpose", "Respond to the enquiry (placeholder text)"],
            ["Channel", channelLabels[lead.source]],
            ["Marketing permission", c.marketing ? "Given" : "Not given"],
            [
              "Exact notice text",
              "Placeholder — approved wording not yet supplied",
            ],
            [
              "Withdrawal history",
              c.status === "Withdrawn"
                ? `Withdrawn ${formatDateTime(c.at)}`
                : "None",
            ],
          ]}
        />
      </Card>
      <Card title="Data requests">
        <div className="flex flex-wrap gap-2">
          {["Locate", "Correct", "Export", "Delete"].map((a) => (
            <Button
              key={a}
              variant={a === "Delete" ? "danger" : "outline"}
              onClick={() => setAction(a)}
            >
              {a} data
            </Button>
          ))}
        </div>
      </Card>
      <ConfirmDialog
        open={!!action}
        onClose={() => setAction("")}
        title={`${action} data request`}
        text="This records a request in the demo only. No data is changed."
        confirmLabel="Record request"
        danger={action === "Delete"}
        confirmWord={action === "Delete" ? "DELETE" : undefined}
        reason
        onConfirm={() => toast(`${action} request noted (demo only)`)}
      />
    </>
  );
}

/** Header, actions and tabs. `compact` is the drawer version. */
export function LeadSummary({
  lead,
  compact,
  initialTab,
}: {
  lead: Lead;
  compact?: boolean;
  initialTab?: string;
}) {
  const tasks = useList("tasks");
  const activities = useList("activities");
  const notes = useList("notes");
  const cases = useList("cases");
  const documents = useList("documents");
  const conversations = useList("conversations");
  const invoices = useList("invoices");
  const appointments = useList("appointments");
  const { nameOf, counsellors } = useStaff();
  const { move, assign, dialog } = useStageChange();
  const finance = useAccess("finance") !== "none";
  const [open, setOpen] = useState<
    "task" | "book" | "note" | "edit" | "counselling" | null
  >(null);
  const close = () => setOpen(null);

  const mine = (tasks.data ?? []).filter((t) => t.leadId === lead.id);
  const next = mine
    .filter((t) => t.state !== "Done")
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))[0];
  const timeline = (activities.data ?? [])
    .filter((a) => a.leadId === lead.id)
    .sort((a, b) => b.at.localeCompare(a.at));
  const lastContact = timeline.find((a) => a.kind === "reply");
  const today = dayKey(new Date());

  const select = "control !min-h-9 !w-auto max-w-full";
  const details = (
    <>
      {lead.fromChatbot && lead.stageId === "new" ? (
        <Notice
          tone="ai"
          action={
            <LinkButton href="/inbox" size="sm">
              Review summary
            </LinkButton>
          }
        >
          <p className="font-bold">
            From chatbot · {channelLabels[lead.source]} · received{" "}
            {formatDateTime(lead.createdAt)}
          </p>
          <p>
            Enquiry: {lead.type}.{" "}
            <Link
              href="/contacts/duplicates"
              className="font-semibold underline"
            >
              Check duplicates
            </Link>
          </p>
          <details>
            <summary className="cursor-pointer">Integration details</summary>
            <p>Conversation ID: demo-conv-{lead.id}</p>
            <p>
              Idempotency reference: demo-idem-{lead.id}{" "}
              <button
                type="button"
                className="cursor-pointer font-semibold underline"
                onClick={() =>
                  void navigator.clipboard
                    ?.writeText(`demo-idem-${lead.id}`)
                    .then(() => toast("Reference copied"))
                }
              >
                Copy
              </button>
            </p>
          </details>
        </Notice>
      ) : null}
      <Card title="Next task">
        {next ? (
          <p className="mb-3 flex flex-wrap items-center gap-2">
            <StatusBadge
              status={
                dayKey(next.dueAt) < today
                  ? "Overdue"
                  : dayKey(next.dueAt) === today
                    ? "Due today"
                    : next.state
              }
            />
            {next.title} · {formatDateTime(next.dueAt)}
          </p>
        ) : (
          <p className="mb-3 text-ink-2">No open task.</p>
        )}
        <Button
          variant="primary"
          className="w-full"
          onClick={() => setOpen("task")}
        >
          Create follow-up task
        </Button>
      </Card>
      <Card
        title="Lead information"
        action={
          <Button variant="ghost" size="sm" onClick={() => setOpen("edit")}>
            Edit
          </Button>
        }
      >
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Avatar name={nameOf(lead.ownerId)} size="sm" />
          <label className="flex flex-wrap items-center gap-2 text-[13px] font-semibold">
            Assigned to
            <select
              className={select}
              value={lead.ownerId ?? ""}
              onChange={(e) => void assign([lead], e.target.value)}
            >
              <option value="">Unassigned</option>
              {counsellors.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <DetailList
          columns={compact ? 1 : 2}
          items={[
            [
              "Last contact",
              lastContact
                ? formatDateTime(lastContact.at)
                : "Not contacted yet",
            ],
            [
              "Lead source (first touch)",
              <ChannelLabel key="c" channel={lead.source} />,
            ],
            ["Campaign", lead.campaign ?? "None"],
            ["Interested in", lead.level ?? lead.service],
            ["Preferred service", lead.service],
            ["Intake", lead.intake],
            ["Preferred destination", lead.destination],
            ["Phone", <RevealPhone key="p" phone={lead.phone} />],
            ["Email", <RevealEmail key="e" email={lead.email} />],
            [
              "Preferred language and hours",
              `English · ${lead.preferredHours ?? "Not sure"}`,
            ],
            ["Communication restrictions", lead.optOut ?? "None recorded"],
            ["Lost reason", lead.lostReason ?? "—"],
          ]}
        />
      </Card>
      {compact ? (
        <Card title="Timeline">
          <Timeline
            items={timeline
              .slice(0, 4)
              .map((a) => ({ id: a.id, title: a.text, at: a.at }))}
          />
        </Card>
      ) : null}
    </>
  );

  const activity = (
    <Card title="Timeline">
      <Timeline
        items={timeline.map((a) => ({
          id: a.id,
          title: a.text,
          at: a.at,
          meta: a.actor,
        }))}
      />
    </Card>
  );
  const applications = (
    <DataState queries={[cases]}>
      {(rows) => {
        const own = rows.filter((c) => c.leadId === lead.id);
        return own.length ? (
          <ul className="space-y-3">
            {own.map((c) => (
              <li key={c.id} className="rounded-card border border-line-2 p-3">
                <Link
                  href={`/applications/${c.id}`}
                  className="font-semibold text-navy underline"
                >
                  {c.serviceType} · {c.country}
                </Link>
                <p className="text-[13px] text-ink-2">{c.programme}</p>
                <StatusBadge status={c.stage} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title="No applications"
            text="Create one from the Applications page."
          />
        );
      }}
    </DataState>
  );
  const noteList = (
    <>
      <Button icon={StickyNote} onClick={() => setOpen("note")}>
        Add note
      </Button>
      <DataState queries={[notes]}>
        {(rows) => {
          const own = rows.filter((n) => n.leadId === lead.id);
          return own.length ? (
            <ul className="space-y-2">
              {own.map((n) => (
                <li key={n.id} className="rounded-card bg-warning-bg p-3">
                  <p className="whitespace-pre-wrap">{n.text}</p>
                  <p className="text-xs text-ink-2">
                    {n.author} · {formatDateTime(n.at)} · Only staff see this
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No notes yet" />
          );
        }}
      </DataState>
    </>
  );

  const base = [{ id: "details", label: "Details", content: details }];
  const items = compact
    ? [
        ...base,
        { id: "activity", label: "Activity", content: activity },
        { id: "applications", label: "Applications", content: applications },
        { id: "notes", label: "Notes", content: noteList },
      ]
    : [
        ...base,
        {
          id: "profile",
          label: "Profile",
          content: <ProfileTab lead={lead} />,
        },
        {
          id: "assessment",
          label: "Assessment",
          content: <AssessmentCard leadId={lead.id} />,
        },
        {
          id: "conversations",
          label: "Conversations",
          content: (
            <DataState queries={[conversations]}>
              {(rows) => {
                const own = rows.filter((c) => c.leadId === lead.id);
                return own.length ? (
                  <ul className="space-y-3">
                    {own.map((c) => (
                      <li key={c.id}>
                        <Card
                          title={<ChannelLabel channel={c.channel} />}
                          action={
                            <LinkButton href="/inbox" size="sm">
                              Open in inbox
                            </LinkButton>
                          }
                        >
                          <div className="rounded-card bg-ai-bg p-3 text-ai">
                            <p className="text-xs font-semibold">
                              AI summary — {c.summary?.state ?? "none"}
                            </p>
                            <p>{c.summary?.goal}</p>
                          </div>
                        </Card>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState title="No conversations" />
                );
              }}
            </DataState>
          ),
        },
        {
          id: "counselling",
          label: "Counselling",
          content: (
            <Card
              title="Counselling history"
              action={
                <Button size="sm" onClick={() => setOpen("counselling")}>
                  Add record
                </Button>
              }
            >
              <Timeline
                items={[
                  ...timeline
                    .filter((a) => a.kind === "counselling")
                    .map((a) => ({
                      id: a.id,
                      title: a.text,
                      at: a.at,
                      meta: a.actor,
                    })),
                  ...(appointments.data ?? [])
                    .filter((a) => a.leadId === lead.id)
                    .map((a) => ({
                      id: a.id,
                      title: `${a.purpose} (${a.status})${a.recap ? `: ${a.recap}` : ""}`,
                      at: a.start,
                      meta: nameOf(a.counsellorId),
                    })),
                ].sort((a, b) => b.at.localeCompare(a.at))}
              />
            </Card>
          ),
        },
        { id: "activity", label: "Activity", content: activity },
        { id: "applications", label: "Applications", content: applications },
        {
          id: "documents",
          label: "Documents",
          content: (
            <>
              <Notice>Personal documents — restricted. Mock files only.</Notice>
              <DataState queries={[documents]}>
                {(rows) => {
                  const own = rows.filter((d) => d.leadId === lead.id);
                  return own.length ? (
                    <ul className="divide-y divide-line rounded-card border border-line-2">
                      {own.map((d) => (
                        <li
                          key={d.id}
                          className="flex flex-wrap justify-between gap-2 p-3"
                        >
                          <span>
                            <Link
                              href={`/documents/${d.id}`}
                              className="font-semibold text-navy underline"
                            >
                              {d.name}
                            </Link>
                            <span className="block text-xs text-ink-2">
                              {d.category} · {d.sizeKb} KB · {d.uploadedVia}
                            </span>
                          </span>
                          <StatusBadge status={d.status} />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyState title="No documents" />
                  );
                }}
              </DataState>
              <LinkButton href="/documents">Go to documents</LinkButton>
            </>
          ),
        },
        { id: "notes", label: "Notes", content: noteList },
        ...(finance
          ? [
              {
                id: "finance",
                label: "Finance",
                content: (
                  <DataState queries={[invoices]}>
                    {(rows) => {
                      const own = rows.filter((i) => i.leadId === lead.id);
                      return own.length ? (
                        <ul className="divide-y divide-line rounded-card border border-line-2">
                          {own.map((i) => (
                            <li
                              key={i.id}
                              className="flex flex-wrap justify-between gap-2 p-3"
                            >
                              <span>
                                {i.number} · due {formatDate(i.dueAt)}
                              </span>
                              <span className="flex gap-2">
                                {formatMoney(i.total)}{" "}
                                <StatusBadge status={i.status} />
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <EmptyState title="No invoices or receipts" />
                      );
                    }}
                  </DataState>
                ),
              },
            ]
          : []),
        {
          id: "consent",
          label: "Consent & privacy",
          content: <ConsentTab lead={lead} />,
        },
      ];

  return (
    <div className="min-w-0 space-y-3">
      <div
        className={cn(
          "flex flex-wrap items-center gap-2",
          !compact && "rounded-card bg-surface p-4 shadow-card",
        )}
      >
        <Avatar name={lead.fullName} size="lg" />
        <div className="min-w-0 flex-1 basis-48">
          <p className="flex flex-wrap items-center gap-2">
            <StageBadge stageId={lead.stageId} />
            <ConsentBadge consent={lead.consent} />
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 text-[13px] text-ink-2">
            <span>{lead.id}</span>
            <ChannelLabel channel={lead.source} />
            <span>Owner: {nameOf(lead.ownerId)}</span>
          </p>
        </div>
        <label className="text-[13px] font-semibold">
          <span className="sr-only">Stage</span>
          <select
            className={select}
            value={lead.stageId}
            onChange={(e) => move(lead, e.target.value)}
          >
            {leadStages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <LinkButton href="/inbox" icon={MessageSquare} size="sm">
          Message
        </LinkButton>
        <Button size="sm" icon={CalendarPlus} onClick={() => setOpen("book")}>
          Book
        </Button>
        <Button size="sm" icon={ListPlus} onClick={() => setOpen("task")}>
          Add task
        </Button>
        <Button size="sm" icon={StickyNote} onClick={() => setOpen("note")}>
          Add note
        </Button>
        {compact ? (
          <LinkButton href={`/leads/${lead.id}`} variant="secondary" size="sm">
            Full record
          </LinkButton>
        ) : null}
        <Menu
          label="More actions"
          items={[
            { label: "Edit lead", onSelect: () => setOpen("edit") },
            {
              label: "Close as lost",
              danger: true,
              onSelect: () => move(lead, "lost"),
            },
          ]}
        />
      </div>
      <Tabs items={items} initial={initialTab} />
      {dialog}
      {open === "task" ? (
        <TaskDialog open onClose={close} leadId={lead.id} />
      ) : null}
      {open === "book" ? (
        <AppointmentDialog open onClose={close} leadId={lead.id} />
      ) : null}
      {open === "note" ? <NoteDialog leadId={lead.id} onClose={close} /> : null}
      {open === "counselling" ? (
        <CounsellingDialog leadId={lead.id} onClose={close} />
      ) : null}
      {open === "edit" ? <LeadDialog open onClose={close} lead={lead} /> : null}
    </div>
  );
}

function Record({
  id,
  back,
  initialTab,
  only,
}: {
  id: string;
  back: [string, string];
  initialTab?: string;
  only?: Lead["type"];
}) {
  const leads = useScopedLeads();
  const all = useList("leads");
  return (
    <DataState queries={[leads, all]}>
      {(rows, everyone) => {
        const lead = rows.find((l) => l.id === id);
        if (!lead)
          return everyone.some((l) => l.id === id) ? (
            <PermissionDenied />
          ) : (
            <NotFoundState what="Lead" />
          );
        if (only && lead.type !== only) return <NotFoundState what="Client" />;
        return (
          <>
            <nav aria-label="Breadcrumb" className="text-[13px]">
              <Link
                href={back[1]}
                className="font-semibold text-navy underline"
              >
                {back[0]}
              </Link>{" "}
              / {lead.fullName}
            </nav>
            <PageHeader
              title={lead.fullName}
              subtitle={[
                lead.type === "work"
                  ? "Work visa client"
                  : lead.type === "study"
                    ? "Student"
                    : "General enquiry",
                lead.destination,
                lead.level,
                lead.intake,
              ]
                .filter(Boolean)
                .join(", ")}
            />
            <LeadSummary key={lead.id} lead={lead} initialTab={initialTab} />
          </>
        );
      }}
    </DataState>
  );
}

export const LeadPage = ({ id }: { id: string }) => (
  <Record id={id} back={["Leads", "/leads"]} />
);
export const StudentPage = ({ id }: { id: string }) => (
  <Record id={id} back={["Students", "/students"]} initialTab="profile" />
);
export const WorkClientPage = ({ id }: { id: string }) => (
  <Record
    id={id}
    back={["Work visa clients", "/work-clients"]}
    initialTab="profile"
    only="work"
  />
);
