"use client";
import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { useList } from "@/data";
import { useCurrentUserId, usePreferences } from "@/data/preferences";
import { useAccess } from "@/features/shared/lookups";
import { cn, dayKey } from "@/lib/format";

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
  if (access === "none" || !tasks.data) return null;

  const today = dayKey(new Date());
  const mine = role === "counsellor";
  const own = tasks.data.filter((t) => !mine || t.ownerId === me);
  const done = own.filter(
    (t) => t.state === "Done" && t.completedAt && dayKey(t.completedAt) === today,
  ).length;
  const left = own.filter(
    (t) => t.state !== "Done" && dayKey(t.dueAt) <= today,
  ).length;
  const total = done + left;
  const finished = total > 0 && !left;

  return (
    <Card
      className="mb-5"
      title="Today's work"
      action={
        <Link href="/tasks" className="font-semibold text-navy underline">
          Open tasks
        </Link>
      }
    >
      <div className="flex items-end justify-between gap-3">
        <p className="text-[1.75rem] font-bold leading-9 tabular-nums">
          {done} <span className="text-ink-2">of {total} done</span>
        </p>
        {finished || (!total && !done) ? (
          <CircleCheck className="pop size-8 text-success" aria-hidden />
        ) : null}
      </div>
      <div
        role="progressbar"
        aria-label="Tasks done today"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        className="mt-2 h-3 overflow-hidden rounded-full bg-neutral-bg"
      >
        <span
          // The key restarts the fill each time the count changes.
          key={`${done}/${total}`}
          className={cn(
            "bar-grow block h-full rounded-full",
            finished ? "bg-success" : "bg-gold",
          )}
          style={{ width: `${total ? (done / total) * 100 : 100}%` }}
        />
      </div>
      <p className="mt-2 text-[0.9375rem] text-ink-2">{message(done, left)}</p>
    </Card>
  );
}
