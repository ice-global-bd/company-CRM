"use client";
import {
  CalendarPlus,
  ListPlus,
  MessageSquarePlus,
  Pencil,
  Plus,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Avatar, StageTag, StatusBadge } from "@/components/ui/badge";
import { Button, LinkButton } from "@/components/ui/button";
import {
  Card,
  DetailList,
  Notice,
  PageHeader,
  StatCard,
  StatGrid,
  Tabs,
  Timeline,
} from "@/components/ui/card";
import { Form } from "@/components/ui/form";
import {
  DataState,
  EmptyState,
  NotFoundState,
  PermissionDenied,
  Skeleton,
} from "@/components/ui/states";
import { withToast } from "@/components/ui/toast";
import { visaLabels } from "@/config/visa";
import { useList, useSave } from "@/data";
import type { ServiceCase, Task, VisaType } from "@/data/types";
import { AppointmentDialog } from "@/features/appointments/appointment-dialog";
import { MoneyStatus } from "@/features/finance/words";
import { ProfileTab } from "@/features/leads/lead-detail";
import {
  useAccess,
  useCanOpenDocuments,
  useStaff,
} from "@/features/shared/lookups";
import { CompleteTaskDialog, TaskDialog } from "@/features/tasks/task-dialogs";
import {
  cn,
  dayKey,
  formatDate,
  formatDateTime,
  formatMoney,
} from "@/lib/format";
import { CaseDocuments, DocumentProgress } from "./case-documents";
import {
  CommunicationDialog,
  DeadlineDialog,
  EditClientDialog,
  NewCaseDialog,
} from "./client-dialogs";
import { ClientPortalPanel } from "@/features/portal/staff-panel";
import { VisaTag } from "./client-list";
import { UploadDialog } from "./document-dialogs";
import {
  type ClientView,
  checklist,
  daysUntil,
  stagesOf,
  summarise,
  useClientViews,
} from "./model";

function Stages({
  item,
  types,
  readOnly,
}: {
  item: ServiceCase;
  types: VisaType[];
  readOnly: boolean;
}) {
  const save = useSave("cases");
  const stages = stagesOf(item, types);
  const current = stages.indexOf(item.stage);
  const move = (stage: string) =>
    void withToast(
      save.mutateAsync({
        id: item.id,
        patch: {
          stage,
          history: [
            ...item.history,
            {
              at: new Date().toISOString(),
              text: `Stage changed from ${item.stage} to ${stage}`,
              actor: "You",
            },
          ],
        },
      }),
      `Stage set to ${stage}`,
    ).catch(() => {});
  const setStatus = (status: ServiceCase["status"]) =>
    void withToast(
      save.mutateAsync({
        id: item.id,
        patch: {
          status,
          history: [
            ...item.history,
            {
              at: new Date().toISOString(),
              text: `Case status changed to ${status}`,
              actor: "You",
            },
          ],
        },
      }),
      `Case ${status.toLowerCase()}`,
    ).catch(() => {});
  return (
    <Card
      title="Application progress"
      action={
        <span className="flex flex-wrap gap-2">
          <label className="text-xs font-semibold">
            <span className="sr-only">Stage</span>
            <select
              disabled={readOnly}
              className="control !min-h-9 !w-auto"
              value={item.stage}
              onChange={(e) => move(e.target.value)}
            >
              {(current < 0 ? [item.stage, ...stages] : stages).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold">
            <span className="sr-only">Case status</span>
            <select
              disabled={readOnly}
              className="control !min-h-9 !w-auto"
              value={item.status}
              onChange={(e) =>
                setStatus(e.target.value as ServiceCase["status"])
              }
            >
              {["Active", "On hold", "Completed", "Withdrawn"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </span>
      }
    >
      <ol
        aria-label="Processing stages"
        className="flex flex-col gap-1 md:flex-row"
      >
        {stages.map((s, i) => (
          <li
            key={s}
            aria-current={i === current ? "step" : undefined}
            className={cn(
              "flex min-w-0 flex-1 items-center gap-2 py-1 text-xs transition-colors duration-500 md:block md:border-t-4 md:pt-1.5",
              i < current
                ? "border-success text-ink-2"
                : i === current
                  ? "border-gold font-bold"
                  : "border-line-2 text-ink-2",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "size-2.5 shrink-0 rounded-full md:hidden",
                i < current
                  ? "bg-success"
                  : i === current
                    ? "bg-gold"
                    : "bg-line-2",
              )}
            />
            {s}
            <span className="sr-only">
              {i < current
                ? " (done)"
                : i === current
                  ? " (current)"
                  : " (to do)"}
            </span>
          </li>
        ))}
      </ol>
      {!readOnly && current >= 0 && current < stages.length - 1 ? (
        <Button
          variant="secondary"
          size="sm"
          className="mt-3"
          onClick={() => move(stages[current + 1] as string)}
        >
          Move to {stages[current + 1]}
        </Button>
      ) : null}
    </Card>
  );
}

function Deadlines({
  item,
  readOnly,
}: {
  item: ServiceCase;
  readOnly: boolean;
}) {
  const save = useSave("cases");
  const [adding, setAdding] = useState(false);
  const sorted = [...item.deadlines].sort(
    (a, b) => Number(a.done) - Number(b.done) || a.date.localeCompare(b.date),
  );
  return (
    <Card
      title="Deadlines and important dates"
      action={
        readOnly ? null : (
          <Button size="sm" icon={Plus} onClick={() => setAdding(true)}>
            Add date
          </Button>
        )
      }
    >
      {sorted.length ? (
        <ul className="divide-y divide-line">
          {sorted.map((d) => {
            const left = daysUntil(d.date);
            return (
              <li key={d.id}>
                <label className="flex min-h-11 cursor-pointer flex-wrap items-center gap-3 py-1">
                  <input
                    type="checkbox"
                    disabled={readOnly}
                    className="size-5"
                    checked={d.done}
                    onChange={(e) =>
                      void withToast(
                        save.mutateAsync({
                          id: item.id,
                          patch: {
                            deadlines: item.deadlines.map((x) =>
                              x.id === d.id
                                ? { ...x, done: e.target.checked }
                                : x,
                            ),
                            history: [
                              ...item.history,
                              {
                                at: new Date().toISOString(),
                                text: `${d.label} ${e.target.checked ? "completed" : "reopened"}`,
                                actor: "You",
                              },
                            ],
                          },
                        }),
                        "Date updated",
                      ).catch(() => {})
                    }
                  />
                  <span
                    className={cn(
                      "min-w-0 flex-1",
                      d.done && "text-ink-2 line-through",
                    )}
                  >
                    {d.label}
                  </span>
                  <span
                    className={cn(
                      "text-xs",
                      !d.done && left < 0
                        ? "font-bold text-danger"
                        : !d.done && left <= 14
                          ? "font-semibold text-warning"
                          : "text-ink-2",
                    )}
                  >
                    {formatDate(d.date)}
                    {d.done
                      ? ""
                      : left < 0
                        ? `, ${-left} days overdue`
                        : left === 0
                          ? ", today"
                          : `, in ${left} days`}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-ink-2">No dates recorded.</p>
      )}
      {adding ? (
        <DeadlineDialog item={item} onClose={() => setAdding(false)} />
      ) : null}
    </Card>
  );
}

function TaskRows({
  tasks,
  onComplete,
}: {
  tasks: Task[];
  onComplete: (t: Task) => void;
}) {
  const { nameOf } = useStaff();
  const today = dayKey(new Date());
  if (!tasks.length) return <p className="text-ink-2">No open tasks.</p>;
  return (
    <ul className="divide-y divide-line">
      {tasks.map((t) => (
        <li
          key={t.id}
          className="flex flex-wrap items-center justify-between gap-2 py-2"
        >
          <span className="min-w-0">
            <span className="font-medium">{t.title}</span>
            <span className="block text-xs text-ink-2">
              {formatDateTime(t.dueAt)}, assigned to {nameOf(t.ownerId)}
            </span>
          </span>
          <span className="flex items-center gap-2">
            <StatusBadge
              status={
                t.state !== "Open"
                  ? t.state
                  : dayKey(t.dueAt) < today
                    ? "Overdue"
                    : dayKey(t.dueAt) === today
                      ? "Due today"
                      : "Open"
              }
            />
            <StatusBadge status={t.priority} />
            <Button size="sm" onClick={() => onComplete(t)}>
              {t.state === "Done" ? "Result" : "Record result"}
            </Button>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Notes({ leadId, caseId }: { leadId: string; caseId?: string }) {
  const notes = useList("notes");
  const save = useSave("notes");
  return (
    <>
      <Card title="Add internal note">
        <Form
          submitLabel="Add note"
          fields={[
            { name: "text", label: "Note or comment", type: "textarea" },
          ]}
          onSubmit={async (v) => {
            await withToast(
              save.mutateAsync({
                create: {
                  leadId,
                  caseId,
                  text: String(v.text),
                  author: "You",
                  at: new Date().toISOString(),
                },
              }),
              "Note added",
            );
          }}
        />
      </Card>
      <DataState queries={[notes]}>
        {(rows) => {
          const own = rows
            .filter((n) => n.leadId === leadId)
            .sort((a, b) => b.at.localeCompare(a.at));
          return own.length ? (
            <ul className="space-y-2">
              {own.map((n) => (
                <li key={n.id} className="rounded-card bg-warning-bg p-3">
                  <p className="whitespace-pre-wrap">{n.text}</p>
                  <p className="text-xs text-ink-2">
                    {n.author}, {formatDateTime(n.at)}. Only staff see this.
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
}

function Workspace({ view, types }: { view: ClientView; types: VisaType[] }) {
  const canOpenDocuments = useCanOpenDocuments();
  const { client } = view;
  const lead = useList("leads").data?.find((l) => l.id === client.leadId);
  const documents = useList("documents");
  const tasks = useList("tasks");
  const activities = useList("activities");
  const appointments = useList("appointments");
  const invoices = useList("invoices");
  const { nameOf } = useStaff();
  const access = useAccess("clients");
  const finance = useAccess("finance");
  // Finance staff see client identity and money, but do not run cases.
  const readOnly = finance === "full" && access === "limited";
  const showMoney = finance !== "none";
  const wanted = useSearchParams().get("case");
  const [caseId, setCaseId] = useState(wanted ?? "");
  const [tab, setTab] = useState("overview");
  const [dialog, setDialog] = useState<
    "edit" | "case" | "task" | "log" | "book" | "upload" | null
  >(null);
  const [completing, setCompleting] = useState<Task | null>(null);
  const item =
    view.cases.find((c) => c.id === caseId) ?? view.open[0] ?? view.cases[0];
  const close = () => setDialog(null);

  const docs = documents.data ?? [];
  const rows = item ? checklist(item, types, docs) : [];
  const summary = summarise(rows);
  const mine = (tasks.data ?? [])
    .filter((t) => t.leadId === client.leadId)
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const history = (activities.data ?? []).filter(
    (a) => a.leadId === client.leadId,
  );
  const meetings = (appointments.data ?? [])
    .filter((a) => a.leadId === client.leadId)
    .sort((a, b) => b.start.localeCompare(a.start));
  const openTasks = mine.filter((t) => t.state !== "Done");
  const done = [
    ...(item?.history ?? []).map((h, i) => ({
      id: `h${i}`,
      title: h.text,
      at: h.at,
      meta: h.actor,
    })),
    ...mine
      .filter((t) => t.state === "Done")
      .map((t) => ({
        id: t.id,
        title: `Completed: ${t.title}`,
        at: t.completedAt ?? t.dueAt,
        meta: nameOf(t.ownerId),
      })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const timeline = [
    ...history.map((a) => ({
      id: a.id,
      title: a.text,
      at: a.at,
      meta: a.actor,
    })),
    ...view.cases.flatMap((c) =>
      c.history.map((h, i) => ({
        id: `${c.id}-${i}`,
        title: `${visaLabels[c.category]}: ${h.text}`,
        at: h.at,
        meta: h.actor,
      })),
    ),
    ...docs
      .filter((d) => d.leadId === client.leadId)
      .flatMap((d) =>
        d.log
          .filter((l) => l.action !== "Viewed")
          .map((l, i) => ({
            id: `${d.id}-${i}`,
            title: `${d.name}: ${l.action}`,
            at: l.at,
            meta: l.by,
          })),
      ),
  ].sort((a, b) => b.at.localeCompare(a.at));

  const overview = item ? (
    <>
      <Stages item={item} types={types} readOnly={readOnly} />
      <StatGrid>
        <StatCard
          label="Documents approved"
          value={`${summary.approved} of ${summary.required}`}
          hint="Required for this category"
        />
        <StatCard label="Waiting for review" value={summary.waiting} />
        <StatCard label="Missing" value={summary.missing} tone="danger" />
        <StatCard
          label="Needs correction or expired"
          value={summary.correction}
          tone="danger"
        />
      </StatGrid>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card
          title="Next steps"
          action={
            <Button size="sm" icon={ListPlus} onClick={() => setDialog("task")}>
              Assign task
            </Button>
          }
        >
          <TaskRows tasks={openTasks.slice(0, 4)} onComplete={setCompleting} />
          {summary.missing + summary.correction ? (
            <p className="mt-2 text-xs">
              Collect from the client:{" "}
              {rows
                .filter(
                  (r) =>
                    r.requirement.required &&
                    [
                      "Missing",
                      "Needs correction",
                      "Rejected",
                      "Expired",
                    ].includes(r.state),
                )
                .map((r) => r.requirement.label)
                .join(", ")}
              .{" "}
              <button
                type="button"
                className="cursor-pointer font-semibold text-navy underline"
                onClick={() => setTab("documents")}
              >
                Open checklist & files
              </button>
            </p>
          ) : null}
        </Card>
        <Deadlines item={item} readOnly={readOnly} />
        <Card
          title="Appointments"
          action={
            <Button
              size="sm"
              icon={CalendarPlus}
              onClick={() => setDialog("book")}
            >
              Book
            </Button>
          }
        >
          {meetings.length ? (
            <ul className="divide-y divide-line">
              {meetings.slice(0, 4).map((a) => (
                <li
                  key={a.id}
                  className="flex flex-wrap justify-between gap-2 py-2"
                >
                  <span>
                    {formatDateTime(a.start)}, {a.purpose}
                  </span>
                  <StatusBadge status={a.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-2">No appointments.</p>
          )}
        </Card>
        <Card title="Already done">
          <Timeline items={done.slice(0, 5)} />
        </Card>
        <Card title="Case details" className="xl:col-span-2">
          <DetailList
            items={[
              ["Visa category", visaLabels[item.category]],
              ["Country", item.country],
              ["Programme, job or purpose", item.programme],
              ["University", item.university ?? "—"],
              ["Case counsellor", nameOf(item.ownerId)],
              ["Priority", item.priority],
              ["Opened", formatDate(item.createdAt)],
              ["Case reference", item.id],
              ["Agreed scope", item.scope ?? "Not yet supplied"],
              ["Fee", item.fee ? formatMoney(item.fee) : "Not yet supplied"],
            ]}
          />
          <details className="mt-3 text-xs">
            <summary className="cursor-pointer font-semibold text-navy">
              Proposal terms
            </summary>
            <p className="mt-1 text-ink-2">
              Scope, price, milestones, exclusions, refund terms and student
              responsibilities are placeholders until approved wording is
              supplied.
            </p>
          </details>
        </Card>
      </div>
    </>
  ) : (
    <EmptyState title="No visa application yet">
      <Button variant="primary" onClick={() => setDialog("case")}>
        Open an application
      </Button>
    </EmptyState>
  );

  const linkedInvoices = (invoices.data ?? []).filter(
    (i) => i.leadId === client.leadId,
  );
  const tabs = [
    { id: "overview", label: "Overview", content: overview },
    {
      id: "documents",
      label: `Checklist & files${summary.missing + summary.correction ? ` (${summary.missing + summary.correction} outstanding)` : ""}`,
      content: !canOpenDocuments ? (
        <Notice>Your role cannot open personal documents.</Notice>
      ) : item ? (
        <CaseDocuments
          key={item.id}
          item={item}
          types={types}
          documents={docs}
          readOnly={readOnly}
          clientName={client.fullName}
        />
      ) : (
        <EmptyState title="Open an application first" />
      ),
    },
    {
      id: "tasks",
      label: "Tasks and dates",
      content: (
        <>
          <Card
            title="Open tasks and follow-ups"
            action={
              <Button
                size="sm"
                icon={ListPlus}
                onClick={() => setDialog("task")}
              >
                Assign task
              </Button>
            }
          >
            <TaskRows tasks={openTasks} onComplete={setCompleting} />
          </Card>
          <Card title="Completed">
            <TaskRows
              tasks={mine.filter((t) => t.state === "Done")}
              onComplete={setCompleting}
            />
          </Card>
          {item ? <Deadlines item={item} readOnly={readOnly} /> : null}
        </>
      ),
    },
    {
      id: "communication",
      label: "Communication",
      content: (
        <>
          <Button icon={MessageSquarePlus} onClick={() => setDialog("log")}>
            Log communication
          </Button>
          <Card title="Communication and follow-up history">
            <Timeline
              items={history
                .filter(
                  (a) =>
                    a.kind === "reply" ||
                    a.kind === "counselling" ||
                    a.kind === "task",
                )
                .sort((a, b) => b.at.localeCompare(a.at))
                .map((a) => ({
                  id: a.id,
                  title: a.text,
                  at: a.at,
                  meta: a.actor,
                }))}
            />
          </Card>
        </>
      ),
    },
    {
      id: "notes",
      label: "Notes",
      content: <Notes leadId={client.leadId} caseId={item?.id} />,
    },
    {
      id: "profile",
      label: "Personal details",
      content: (
        <>
          <Card
            title="Personal and contact information"
            action={
              readOnly ? null : (
                <Button
                  size="sm"
                  icon={Pencil}
                  onClick={() => setDialog("edit")}
                >
                  Edit
                </Button>
              )
            }
          >
            <DetailList
              items={[
                ["Full name", client.fullName],
                ["Phone", client.phone],
                ["Email", client.email],
                [
                  "Date of birth",
                  client.dateOfBirth
                    ? formatDate(client.dateOfBirth)
                    : undefined,
                ],
                ["Nationality", client.nationality],
                ["Passport number", client.passportNumber],
                [
                  "Passport expiry",
                  client.passportExpiry
                    ? formatDate(client.passportExpiry)
                    : undefined,
                ],
                ["Address", client.address],
                ["Emergency contact", client.emergencyContact],
              ]}
            />
          </Card>
          {lead && lead.type !== "general" ? <ProfileTab lead={lead} /> : null}
        </>
      ),
    },
    {
      id: "portal",
      label: "Client portal",
      content: (
        <ClientPortalPanel
          clientId={client.id}
          clientName={client.fullName}
          email={client.email}
          readOnly={readOnly}
        />
      ),
    },
    {
      id: "timeline",
      label: "Timeline",
      content: (
        <Card title="Everything that has happened">
          <Timeline items={timeline} />
        </Card>
      ),
    },
    ...(showMoney
      ? [
          {
            id: "finance",
            label: "Money",
            content: (
              <Card
                title="Bills"
                action={
                  <LinkButton size="sm" href="/finance/invoices">
                    Bills and receipts
                  </LinkButton>
                }
              >
                {linkedInvoices.length ? (
                  <ul className="divide-y divide-line">
                    {linkedInvoices.map((i) => (
                      <li
                        key={i.id}
                        className="flex flex-wrap justify-between gap-2 py-2"
                      >
                        <span>
                          {i.number}, pay by {formatDate(i.dueAt)}
                        </span>
                        <span className="flex gap-2">
                          {formatMoney(i.total)}{" "}
                          <MoneyStatus group="bill" status={i.status} />
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-ink-2">No bills.</p>
                )}
              </Card>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <nav aria-label="Breadcrumb" className="text-xs">
        <Link href="/clients" className="font-semibold text-navy underline">
          Clients
        </Link>{" "}
        / {client.fullName}
      </nav>
      <PageHeader
        title={client.fullName}
        subtitle={view.cases
          .map((c) => `${visaLabels[c.category]}, ${c.country}`)
          .join(" · ")}
        actions={
          readOnly || !item ? null : (
            <Button
              variant="primary"
              icon={Upload}
              onClick={() => setDialog("upload")}
            >
              Upload document
            </Button>
          )
        }
      />
      <section className="surface-card space-y-3 rounded-card p-5">
        <div className="flex flex-wrap items-start gap-3">
          <Avatar name={client.fullName} size="lg" />
          <div className="min-w-0 flex-1 basis-52">
            <p className="flex flex-wrap items-center gap-1.5">
              {view.cases.map((c) => (
                <VisaTag key={c.id} category={c.category} />
              ))}
              <StatusBadge status={client.status} />
              <span className="text-xs text-ink-2">Priority</span>
              <StatusBadge status={client.priority} />
            </p>
            <p className="text-xs text-ink-2">
              {client.id}. Counsellor:{" "}
              <b className="text-ink">{nameOf(client.counsellorId)}</b>
              {client.teamIds.length
                ? `, supported by ${client.teamIds.map(nameOf).join(", ")}`
                : ""}
              . Client since {formatDate(client.since)}.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              icon={MessageSquarePlus}
              onClick={() => setDialog("log")}
            >
              Log contact
            </Button>
            <Button size="sm" icon={ListPlus} onClick={() => setDialog("task")}>
              Task
            </Button>
            <Button
              size="sm"
              icon={CalendarPlus}
              onClick={() => setDialog("book")}
            >
              Book
            </Button>
            {readOnly ? null : (
              <Button size="sm" icon={Pencil} onClick={() => setDialog("edit")}>
                Edit
              </Button>
            )}
            {client.convertedFromLead ? (
              <LinkButton
                size="sm"
                variant="ghost"
                href={`/leads/${client.leadId}`}
              >
                Original lead
              </LinkButton>
            ) : null}
          </div>
        </div>
        <div
          className="flex flex-wrap items-stretch gap-2"
          role="tablist"
          aria-label="Visa applications"
        >
          {view.cases.map((c) => {
            const s = summarise(checklist(c, types, docs));
            return (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={c.id === item?.id}
                onClick={() => setCaseId(c.id)}
                className={cn(
                  "min-w-52 cursor-pointer rounded-card border-2 p-2.5 text-left",
                  c.id === item?.id
                    ? "border-navy bg-pale"
                    : "border-line-2 hover:bg-pale",
                )}
              >
                <span className="block text-xs font-bold">
                  {visaLabels[c.category]}, {c.country}
                </span>
                <span className="my-1.5 flex flex-wrap items-center gap-1.5">
                  <StageTag stage={c.stage} />
                  {c.status === "Active" ? null : (
                    <StatusBadge status={c.status} />
                  )}
                </span>
                <DocumentProgress approved={s.approved} required={s.required} />
              </button>
            );
          })}
          {readOnly ? null : (
            <button
              type="button"
              onClick={() => setDialog("case")}
              className="flex min-h-11 cursor-pointer items-center gap-1 rounded-card border-2 border-dashed border-line-3 px-3 text-xs font-semibold text-navy hover:bg-pale"
            >
              <Plus className="size-4" aria-hidden />
              New application
            </button>
          )}
        </div>
      </section>
      {view.alerts.length ? (
        <Notice tone={view.alerts.some((a) => a.urgent) ? "danger" : "warning"}>
          <ul className="flex flex-wrap gap-x-4">
            {view.alerts.slice(0, 6).map((a) => (
              <li key={a.text} className={a.urgent ? "font-bold" : ""}>
                {a.text}
              </li>
            ))}
          </ul>
        </Notice>
      ) : null}
      <Tabs value={tab} onChange={setTab} items={tabs} />
      {dialog === "edit" ? (
        <EditClientDialog client={client} onClose={close} />
      ) : null}
      {dialog === "case" ? (
        <NewCaseDialog client={client} onClose={close} onCreated={setCaseId} />
      ) : null}
      {dialog === "task" ? (
        <TaskDialog open onClose={close} leadId={client.leadId} />
      ) : null}
      {dialog === "log" ? (
        <CommunicationDialog client={client} onClose={close} />
      ) : null}
      {dialog === "book" ? (
        <AppointmentDialog open onClose={close} leadId={client.leadId} />
      ) : null}
      {dialog === "upload" && item ? (
        <UploadDialog
          item={item}
          requirements={rows.map((r) => r.requirement)}
          onClose={close}
        />
      ) : null}
      <CompleteTaskDialog
        task={completing}
        onClose={() => setCompleting(null)}
      />
    </>
  );
}

function Loader({ id }: { id: string }) {
  const views = useClientViews();
  const all = useList("clients");
  return (
    <DataState queries={[views, all]}>
      {(rows, everyone) => {
        const view = rows.find((v) => v.client.id === id);
        if (!view)
          return everyone.some((c) => c.id === id) ? (
            <PermissionDenied />
          ) : (
            <NotFoundState what="Client" />
          );
        return <Workspace key={id} view={view} types={views.types} />;
      }}
    </DataState>
  );
}

export function ClientProfile({ id }: { id: string }) {
  return (
    <Suspense fallback={<Skeleton rows={6} />}>
      <Loader id={id} />
    </Suspense>
  );
}
