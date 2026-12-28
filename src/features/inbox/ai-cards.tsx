"use client";
import { Sparkles } from "lucide-react";
import { useState } from "react";
import { Badge, OriginBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { FormDialog } from "@/components/ui/form";
import { DataState, EmptyState } from "@/components/ui/states";
import { withToast } from "@/components/ui/toast";
import { isLive } from "@/config/env";
import { useList, useSave } from "@/data";
import type { Conversation } from "@/data/types";
import { formatDate, formatDateTime } from "@/lib/format";

/** AI proposes; staff confirm. Nothing here changes stage, sends messages or touches finance. */
export function SummaryCard({ conversation }: { conversation: Conversation }) {
  const save = useSave("conversations");
  const [editing, setEditing] = useState(false);
  const s = conversation.summary;
  if (!s) return null;
  const update = (patch: Partial<typeof s>, message: string) =>
    withToast(
      save.mutateAsync({
        id: conversation.id,
        patch: { summary: { ...s, ...patch } },
      }),
      message,
    ).catch(() => {});
  if (s.state === "discarded")
    return (
      <Notice
        tone="neutral"
        action={
          <Button
            size="sm"
            onClick={() =>
              void update({ state: "unconfirmed" }, "Summary restored")
            }
          >
            Restore
          </Button>
        }
      >
        AI summary discarded.
      </Notice>
    );
  const list = (title: string, items: string[]) => (
    <div>
      <p className="text-[0.8125rem] font-bold">{title}</p>
      <ul className="list-inside list-disc">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </div>
  );
  return (
    <section className="space-y-2 rounded-card bg-ai-bg p-3 text-[0.875rem]">
      <h3 className="flex items-center gap-1.5 font-bold text-ai">
        <Sparkles className="size-4" aria-hidden />
        AI summary — {s.state === "confirmed" ? "confirmed" : "unconfirmed"}
      </h3>
      {s.edited ? (
        <p className="rounded-control bg-surface p-2">
          <span className="text-[0.8125rem] font-bold">Staff edit: </span>
          {s.edited}
        </p>
      ) : null}
      <details open={!s.edited}>
        <summary className="cursor-pointer font-semibold">
          {s.edited ? "View original" : "Details"}
        </summary>
        <div className="mt-1 space-y-2">
          <p>
            <span className="font-bold">Goal: </span>
            {s.goal}
          </p>
          {list("Collected facts", s.facts)}
          {list("Missing information", s.missing)}
          {list("Questions asked", s.asked)}
          {isLive ? null : (
            <p>
              <span className="font-bold">Sources used: </span>Demo government
              guidance page
            </p>
          )}
          <p>
            <span className="font-bold">Suggested next step: </span>
            {s.next}
          </p>
        </div>
      </details>
      {s.state === "confirmed" ? (
        <p className="font-semibold text-success">
          Confirmed by {s.confirmedBy}, {formatDateTime(s.confirmedAt)}
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              void update(
                {
                  state: "confirmed",
                  confirmedBy: "you",
                  confirmedAt: new Date().toISOString(),
                },
                "Summary confirmed",
              )
            }
          >
            Confirm
          </Button>
          <Button size="sm" onClick={() => setEditing(true)}>
            Edit
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              void update({ state: "discarded" }, "Summary discarded")
            }
          >
            Discard
          </Button>
        </div>
      )}
      {editing ? (
        <FormDialog
          open
          onClose={() => setEditing(false)}
          title="Edit summary"
          description="The original stays viewable."
          submitLabel="Save edit"
          initial={{ text: s.edited ?? `${s.goal}. Next: ${s.next}` }}
          fields={[{ name: "text", label: "Summary", type: "textarea" }]}
          onSubmit={async (v) => {
            await update({ edited: String(v.text) }, "Summary edited");
          }}
        />
      ) : null}
    </section>
  );
}

/** Only three outcomes exist. Never a decision, never a percentage. */
export function AssessmentCard({ leadId }: { leadId: string }) {
  const assessments = useList("assessments");
  const sources = useList("sources");
  const save = useSave("assessments");
  const [adding, setAdding] = useState(false);
  return (
    <DataState queries={[assessments, sources]}>
      {(rows, allSources) => {
        const a = rows.find((r) => r.leadId === leadId);
        if (!a)
          return (
            <EmptyState
              title="Not enough information"
              text="No preliminary assessment exists for this lead."
            />
          );
        const used = allSources.filter((s) => a.sourceIds.includes(s.id));
        const stale = !used.length || used.some((s) => s.status !== "Verified");
        const outcomes: [string, string][] = [
          ["University admission", a.admission],
          ["Visa requirements", a.visa],
          ["Financial readiness", a.financial],
        ];
        return (
          <section className="space-y-3 rounded-card border border-line-2 bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-bold">Preliminary assessment</h3>
              <Badge tone="ai">AI · not a decision</Badge>
            </div>
            <p className="text-[0.875rem] text-ink-2">
              Programme: {a.programme} · Checked: {formatDate(a.generatedAt)}
            </p>
            {stale ? (
              <Notice tone="warning">
                A source is stale or missing. Counsellor review is required.
              </Notice>
            ) : null}
            <ul>
              {outcomes.map(([label, outcome]) => (
                <li
                  key={label}
                  className="flex flex-wrap justify-between gap-2 border-t border-line py-2"
                >
                  <span className="font-medium">{label}</span>
                  <StatusBadge status={outcome} />
                </li>
              ))}
            </ul>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] text-[0.875rem]">
                <thead>
                  <tr className="bg-page text-left">
                    <th className="p-2">Requirement</th>
                    <th className="p-2">Needed</th>
                    <th className="p-2">Client (origin)</th>
                    <th className="p-2">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {a.requirements.map((r) => (
                    <tr key={r.label} className="border-t border-line">
                      <td className="p-2">{r.label}</td>
                      <td className="p-2">{r.needed}</td>
                      <td className="p-2">
                        {r.student} <OriginBadge origin={r.origin} />
                      </td>
                      <td className="p-2">{r.result}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[0.875rem]">
              <b>Missing:</b> {a.missing.join(", ")}
            </p>
            <p className="text-[0.875rem]">
              <b>Alternatives suggested:</b> {a.alternatives.join(", ")}
            </p>
            <div className="text-[0.875rem]">
              <b>Sources:</b>
              <ul>
                {used.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-2">
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-navy underline"
                    >
                      {s.title}
                    </a>{" "}
                    last verified {formatDate(s.checkedOn)}{" "}
                    <StatusBadge status={s.status} />
                  </li>
                ))}
              </ul>
            </div>
            {a.counsellorOutcome ? (
              <Notice tone="success">
                Counsellor outcome by {a.counsellorOutcome.by},{" "}
                {formatDateTime(a.counsellorOutcome.at)}:{" "}
                {a.counsellorOutcome.note}
              </Notice>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setAdding(true)}>
                Add counsellor outcome
              </Button>
            </div>
            <p className="text-[0.8125rem] italic text-ink-2">
              Final decisions belong to institutions and government authorities.
            </p>
            {adding ? (
              <FormDialog
                open
                onClose={() => setAdding(false)}
                title="Counsellor review"
                submitLabel="Record outcome"
                fields={[
                  {
                    name: "note",
                    label: "Outcome and next step",
                    type: "textarea",
                  },
                ]}
                onSubmit={async (v) => {
                  await withToast(
                    save.mutateAsync({
                      id: a.id,
                      patch: {
                        counsellorOutcome: {
                          by: "you",
                          at: new Date().toISOString(),
                          note: String(v.note),
                        },
                      },
                    }),
                    "Outcome recorded",
                  );
                }}
              />
            ) : null}
          </section>
        );
      }}
    </DataState>
  );
}
