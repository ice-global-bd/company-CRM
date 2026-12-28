"use client";
import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { useList } from "@/data";
import { useCurrentUserId, usePreferences } from "@/data/preferences";
import { useAccess } from "@/features/shared/lookups";
import { dayKey } from "@/lib/format";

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
      <div className="flex items-center gap-5">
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
          <p className="text-[1.75rem] font-bold leading-9 tabular-nums">
            {done} <span className="text-ink-2">of {total} done</span>
          </p>
          <p className="text-[0.9375rem] text-ink-2">{message(done, left)}</p>
        </div>
      </div>
    </Card>
  );
}
