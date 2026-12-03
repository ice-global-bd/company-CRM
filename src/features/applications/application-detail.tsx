"use client";
import { Check, Circle } from "lucide-react";
import Link from "next/link";
import { StatusBadge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import {
  Card,
  DetailList,
  Notice,
  PageHeader,
  Tabs,
  Timeline,
} from "@/components/ui/card";
import { Form } from "@/components/ui/form";
import { DataState, NotFoundState } from "@/components/ui/states";
import { withToast } from "@/components/ui/toast";
import { caseStages } from "@/config/lists";
import { useList, useSave } from "@/data";
import { leadName, useAccess, useStaff } from "@/features/shared/lookups";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { Progress } from "./applications";

export function ApplicationDetail({ id }: { id: string }) {
  const cases = useList("cases");
  const leads = useList("leads");
  const documents = useList("documents");
  const activities = useList("activities");
  const notes = useList("notes");
  const invoices = useList("invoices");
  const save = useSave("cases");
  const addNote = useSave("notes");
  const { nameOf } = useStaff();
  const finance = useAccess("finance") !== "none";

  return (
    <DataState queries={[cases, leads, documents, activities, notes, invoices]}>
      {(rows, people, docs, acts, noteRows, invoiceRows) => {
        const c = rows.find((r) => r.id === id);
        if (!c) return <NotFoundState what="Application" />;
        const update = (patch: Partial<typeof c>, message: string) =>
          void withToast(save.mutateAsync({ id: c.id, patch }), message).catch(
            () => {},
          );
        const overview = (
          <>
            <Card title="Case">
              <DetailList
                items={[
                  [
                    "Client",
                    <Link
                      key="l"
                      href={`/leads/${c.leadId}`}
                      className="text-navy underline"
                    >
                      {leadName(people, c.leadId)}
                    </Link>,
                  ],
                  ["Service type", c.serviceType],
                  ["Country", c.country],
                  ["University", c.university],
                  ["Programme", c.programme],
                  ["Assigned counsellor", nameOf(c.ownerId)],
                  ["Agreed scope", c.scope],
                  ["Fee", c.fee ? formatMoney(c.fee) : "Not yet supplied"],
                  ["Opened", formatDate(c.createdAt)],
                ]}
              />
            </Card>
            <Card title="Milestones" action={<Progress item={c} />}>
              <ul className="divide-y divide-line">
                {c.milestones.map((m, i) => (
                  <li key={m.label}>
                    <label className="flex min-h-11 cursor-pointer flex-wrap items-center gap-3">
                      <input
                        type="checkbox"
                        className="size-5 accent-navy"
                        checked={m.done}
                        onChange={(e) =>
                          update(
                            {
                              milestones: c.milestones.map((x, n) =>
                                n === i ? { ...x, done: e.target.checked } : x,
                              ),
                            },
                            "Milestone updated",
                          )
                        }
                      />
                      <span className="flex-1">{m.label}</span>
                      <span className="text-[13px] text-ink-2">
                        Due {formatDate(m.due)}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </Card>
          </>
        );
        const checklist = (
          <Card title="Required documents">
            <Notice>
              Restricted personal documents. Uploads are mock references.
            </Notice>
            <ul className="mt-3 divide-y divide-line">
              {c.checklist.map((item) => {
                const doc = docs.find((d) => d.id === item.documentId);
                return (
                  <li
                    key={item.label}
                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                  >
                    <span className="flex items-center gap-2">
                      {doc ? (
                        <Check
                          className="size-4 text-success"
                          aria-label="Received"
                        />
                      ) : (
                        <Circle
                          className="size-4 text-line-3"
                          aria-label="Missing"
                        />
                      )}
                      {item.label}
                    </span>
                    {doc ? (
                      <span className="flex items-center gap-2">
                        <Link
                          href={`/documents/${doc.id}`}
                          className="text-navy underline"
                        >
                          {doc.name}
                        </Link>
                        <StatusBadge status={doc.verification} />
                      </span>
                    ) : (
                      <LinkButton href="/documents" size="sm">
                        Add reference
                      </LinkButton>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        );
        const proposal = (
          <Card title="Proposal">
            <Notice tone="warning">
              Placeholders until the owner supplies approved wording. Nothing
              here is a commitment.
            </Notice>
            <div className="mt-3">
              <DetailList
                columns={1}
                items={[
                  "Scope",
                  "Price",
                  "Milestones",
                  "Exclusions",
                  "Refund terms",
                  "Student responsibilities",
                ].map((h) => [h, "— Not yet supplied"])}
              />
            </div>
          </Card>
        );
        const own = noteRows.filter((n) => n.caseId === c.id);
        const noteTab = (
          <>
            <Card title="Add internal note">
              <Form
                submitLabel="Add note"
                fields={[{ name: "text", label: "Note", type: "textarea" }]}
                onSubmit={async (v) => {
                  await withToast(
                    addNote.mutateAsync({
                      create: {
                        leadId: c.leadId,
                        caseId: c.id,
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
            {own.map((n) => (
              <div key={n.id} className="rounded-card bg-warning-bg p-3">
                <p>{n.text}</p>
                <p className="text-xs text-ink-2">
                  {n.author} · {formatDateTime(n.at)}
                </p>
              </div>
            ))}
          </>
        );
        const history = (
          <Card title="Activity history">
            <Timeline
              items={[...acts.filter((a) => a.leadId === c.leadId)]
                .sort((a, b) => b.at.localeCompare(a.at))
                .map((a) => ({
                  id: a.id,
                  title: a.text,
                  at: a.at,
                  meta: a.actor,
                }))}
            />
          </Card>
        );
        const linked = invoiceRows.filter((i) => i.caseId === c.id);
        return (
          <>
            <nav aria-label="Breadcrumb" className="text-[13px]">
              <Link
                href="/applications"
                className="font-semibold text-navy underline"
              >
                Applications
              </Link>{" "}
              / {c.id}
            </nav>
            <PageHeader
              eyebrow={c.serviceType}
              title={leadName(people, c.leadId)}
              subtitle={[c.country, c.university, c.programme]
                .filter(Boolean)
                .join(" • ")}
              actions={
                <label className="flex items-center gap-2 text-[13px] font-semibold">
                  Stage
                  <select
                    className="control !w-auto"
                    value={c.stage}
                    onChange={(e) =>
                      update({ stage: e.target.value }, "Stage updated")
                    }
                  >
                    {caseStages.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
              }
            />
            <ol aria-label="Application stage" className="flex flex-wrap gap-1">
              {caseStages
                .filter((s) => s !== "Withdrawn")
                .map((s) => (
                  <li
                    key={s}
                    aria-current={s === c.stage ? "step" : undefined}
                    className={
                      s === c.stage
                        ? "bg-gold px-3 py-1 text-[13px] font-bold text-on-gold"
                        : "bg-surface px-3 py-1 text-[13px] text-ink-2"
                    }
                  >
                    {s}
                  </li>
                ))}
              {c.stage === "Withdrawn" ? (
                <li
                  aria-current="step"
                  className="bg-neutral-bg px-3 py-1 text-[13px] font-bold"
                >
                  Withdrawn
                </li>
              ) : null}
            </ol>
            <Tabs
              items={[
                { id: "overview", label: "Overview", content: overview },
                { id: "documents", label: "Documents", content: checklist },
                { id: "proposal", label: "Proposal", content: proposal },
                { id: "notes", label: "Notes", content: noteTab },
                { id: "activity", label: "Activity", content: history },
                ...(finance
                  ? [
                      {
                        id: "invoices",
                        label: "Invoices",
                        content: (
                          <Card title="Linked invoices">
                            {linked.length ? (
                              linked.map((i) => (
                                <p
                                  key={i.id}
                                  className="flex flex-wrap gap-2 py-1"
                                >
                                  {i.number} · {formatMoney(i.total)}{" "}
                                  <StatusBadge status={i.status} />
                                </p>
                              ))
                            ) : (
                              <p className="text-ink-2">No invoices linked.</p>
                            )}
                          </Card>
                        ),
                      },
                    ]
                  : []),
              ]}
            />
          </>
        );
      }}
    </DataState>
  );
}
