"use client";
import { CircleCheck } from "lucide-react";
import { useState } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { Button, LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useList } from "@/data";
import { useCurrentUserId, usePreferences } from "@/data/preferences";
import type { Task } from "@/data/types";
import { leadName, useAccess, useScopedLeads } from "@/features/shared/lookups";
import { CompleteTaskDialog } from "@/features/tasks/task-dialogs";
import { dayKey, relativeTime } from "@/lib/format";

const RING = 2 * Math.PI * 42;

/** A line that fits how far the day has got. Kept short and never scolding. */
const message = (done: number, left: number) => {
  if (!done && !left) return "Nothing due today.";
  if (!left) return "All done for today. Nice work.";
  if (!done) return "Start with the oldest one.";
  return done >= left ? "More than halfway there." : "Good start. Keep going.";
};

/**
 * Today's tasks and follow-ups: finished today against still due or overdue.
 * Counsellors see their own; the owner and operations see the team's.
 */
export function DayProgress() {
  const { role } = usePreferences();
  const me = useCurrentUserId();
  const access = useAccess("tasks");
  const tasks = useList("tasks");
  const leads = useScopedLeads();
  const [completing, setCompleting] = useState<Task | null>(null);
  if (access === "none" || !tasks.data) return null;

  const today = dayKey(new Date());
  const mine = role === "counsellor";
  const own = tasks.data.filter((t) => !mine || t.ownerId === me);
  const done = own.filter(
    (t) => t.state === "Done" && t.completedAt && dayKey(t.completedAt) === today,
  ).length;
  const waiting = own
    .filter((t) => t.state !== "Done" && dayKey(t.dueAt) <= today)
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const left = waiting.length;
  // A task waiting on the client is not something staff can start.
  const next =
    waiting.find((t) => t.state !== "Waiting for client") ?? waiting[0];
  const total = done + left;
  const finished = total > 0 && !left;

  return (
    <Card
      className="mb-5"
      title="Today's work"
      action={
        <LinkButton href="/tasks" variant="ghost" size="sm">
          All tasks
        </LinkButton>
      }
    >
      <div className="flex flex-wrap items-center gap-5">
        <div
          role="progressbar"
          aria-label="Tasks done today"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
          className="relative size-24 shrink-0"
        >
          <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
            <circle cx="50" cy="50" r="42" fill="none" stroke="var(--neutral-bg)" strokeWidth="12" />
            <circle
              // The key redraws the ring each time the count changes.
              key={`${done}/${total}`}
              cx="50"
              cy="50"
              r="42"
              fill="none"
              stroke={finished ? "var(--cat-3)" : "var(--brand-gold)"}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={`${(total ? done / total : 1) * RING} ${RING}`}
              className="pie-seg"
              style={{ ["--c" as string]: RING, opacity: total && !done ? 0 : 1 }}
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-xl font-bold tabular-nums text-navy">
            {finished || !total ? (
              <CircleCheck className="pop size-9 text-success" aria-hidden />
            ) : (
              `${Math.round((done / total) * 100)}%`
            )}
          </span>
        </div>
        <div>
          <p className="text-3xl font-bold leading-9 tabular-nums">
            {done} <span className="text-ink-2">of {total} done</span>
          </p>
          <p className="text-sm text-ink-2">{message(done, left)}</p>
        </div>
        {next ? (
          <div className="flex min-w-0 flex-1 basis-80 flex-wrap items-center gap-3 rounded-control bg-pale p-4 lg:ml-4">
            <div className="min-w-0 flex-1 basis-48">
              <p className="flex items-center gap-2 text-xs font-semibold text-ink-2">
                Next up
                <StatusBadge
                  status={dayKey(next.dueAt) < today ? "Overdue" : "Due today"}
                />
              </p>
              <p className="mt-1 text-lg font-bold">{next.title}</p>
              <p className="text-xs text-ink-2">
                {next.leadId ? `${leadName(leads.data ?? [], next.leadId)} · ` : ""}
                {relativeTime(next.dueAt)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {next.leadId ? (
                <LinkButton href={`/leads/${next.leadId}`}>Open lead</LinkButton>
              ) : null}
              <Button variant="primary" onClick={() => setCompleting(next)}>
                Record result
              </Button>
            </div>
          </div>
        ) : null}
      </div>
      <CompleteTaskDialog
        task={completing}
        onClose={() => setCompleting(null)}
      />
    </Card>
  );
}
