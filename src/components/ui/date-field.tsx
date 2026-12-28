"use client";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Popover } from "radix-ui";
import { useState } from "react";
import { cn } from "@/lib/format";

/**
 * A themed date (and optional time) picker, instead of the browser's own popup,
 * which cannot be styled and shows month-first dates. The value has the same
 * shape the native inputs gave: "YYYY-MM-DD", or "YYYY-MM-DDTHH:mm" with time.
 */

const pad = (n: number) => String(n).padStart(2, "0");
const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const weekdays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

interface Parts {
  y: number;
  m: number;
  d: number;
  h: number;
  min: number;
}

function parse(value: string | undefined): Parts | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(value ?? "");
  return m ? { y: +m[1]!, m: +m[2]!, d: +m[3]!, h: +(m[4] ?? 9), min: +(m[5] ?? 0) } : null;
}

const join = (p: Parts, withTime: boolean) =>
  `${p.y}-${pad(p.m)}-${pad(p.d)}${withTime ? `T${pad(p.h)}:${pad(p.min)}` : ""}`;

const clock = (h: number, min: number) => `${h % 12 || 12}:${pad(min)} ${h < 12 ? "AM" : "PM"}`;

function show(p: Parts | null, withTime: boolean) {
  if (!p) return "";
  const day = `${p.d} ${months[p.m - 1]!.slice(0, 3)} ${p.y}`;
  return withTime ? `${day}, ${clock(p.h, p.min)}` : day;
}

function today(): Parts {
  const now = new Date();
  return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate(), h: 9, min: 0 };
}

export function DateField({
  id,
  value,
  onChange,
  withTime,
  invalid,
  describedBy,
  clearable,
}: {
  id?: string;
  value: string | undefined;
  onChange: (value: string) => void;
  withTime?: boolean;
  invalid?: boolean;
  describedBy?: string;
  clearable?: boolean;
}) {
  const parts = parse(value);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState({ y: (parts ?? today()).y, m: (parts ?? today()).m });
  const now = today();

  const first = new Date(Date.UTC(view.y, view.m - 1, 1)).getUTCDay();
  const length = new Date(Date.UTC(view.y, view.m, 0)).getUTCDate();
  const step = (by: number) =>
    setView(({ y, m }) => {
      const next = m + by;
      return next < 1 ? { y: y - 1, m: 12 } : next > 12 ? { y: y + 1, m: 1 } : { y, m: next };
    });
  const set = (patch: Partial<Parts>, close = false) => {
    onChange(join({ ...(parts ?? now), ...patch }, !!withTime));
    if (close) setOpen(false);
  };
  const hour12 = (parts ?? now).h % 12 || 12;
  const pm = (parts ?? now).h >= 12;

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setView({ y: (parts ?? now).y, m: (parts ?? now).m });
      }}
    >
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className="control flex cursor-pointer items-center justify-between gap-2 text-left"
        >
          <span className={cn(!parts && "text-ink-2")}>
            {show(parts, !!withTime) || (withTime ? "Choose date and time" : "Choose date")}
          </span>
          <CalendarDays className="size-4 shrink-0 text-navy" aria-hidden />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="z-60 w-[19.5rem] rounded-[1.25rem] border border-line-2 bg-surface p-4 shadow-overlay"
        >
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => step(-1)}
              className="flex size-9 cursor-pointer items-center justify-center rounded-control text-navy hover:bg-pale"
            >
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <strong aria-live="polite">
              {months[view.m - 1]} {view.y}
            </strong>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => step(1)}
              className="flex size-9 cursor-pointer items-center justify-center rounded-control text-navy hover:bg-pale"
            >
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[0.875rem]">
            {weekdays.map((w) => (
              <span key={w} aria-hidden className="py-1 text-[0.8125rem] font-semibold text-ink-2">
                {w}
              </span>
            ))}
            {Array.from({ length: first }, (_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: empty cells before the first of the month
              <span key={`b${i}`} />
            ))}
            {Array.from({ length }, (_, i) => {
              const day = i + 1;
              const chosen = parts?.y === view.y && parts.m === view.m && parts.d === day;
              const isToday = now.y === view.y && now.m === view.m && now.d === day;
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={chosen}
                  aria-label={`${day} ${months[view.m - 1]} ${view.y}`}
                  onClick={() => set({ y: view.y, m: view.m, d: day }, !withTime)}
                  className={cn(
                    "flex size-9 cursor-pointer items-center justify-center justify-self-center rounded-full font-medium",
                    chosen
                      ? "bg-brand font-bold text-on-brand"
                      : isToday
                        ? "border border-navy text-navy hover:bg-pale"
                        : "hover:bg-pale",
                  )}
                >
                  {day}
                </button>
              );
            })}
          </div>
          {withTime ? (
            <div className="mt-3 flex items-center gap-2 border-t border-line pt-3">
              <select
                aria-label="Hour"
                className="control !min-h-10"
                value={hour12}
                onChange={(e) => set({ h: (Number(e.target.value) % 12) + (pm ? 12 : 0) })}
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
                  <option key={h} value={h}>
                    {pad(h)}
                  </option>
                ))}
              </select>
              <span aria-hidden>:</span>
              <select
                aria-label="Minute"
                className="control !min-h-10"
                value={(parts ?? now).min}
                onChange={(e) => set({ min: Number(e.target.value) })}
              >
                {Array.from({ length: 12 }, (_, i) => i * 5).map((m) => (
                  <option key={m} value={m}>
                    {pad(m)}
                  </option>
                ))}
              </select>
              <select
                aria-label="AM or PM"
                className="control !min-h-10"
                value={pm ? "pm" : "am"}
                onChange={(e) => set({ h: (hour12 % 12) + (e.target.value === "pm" ? 12 : 0) })}
              >
                <option value="am">AM</option>
                <option value="pm">PM</option>
              </select>
            </div>
          ) : null}
          <div className="mt-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setView({ y: now.y, m: now.m });
                set({ y: now.y, m: now.m, d: now.d }, !withTime);
              }}
              className="cursor-pointer text-[0.875rem] font-semibold text-navy underline"
            >
              Today
            </button>
            {clearable && parts ? (
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
                className="cursor-pointer text-[0.875rem] font-semibold text-ink-2 underline"
              >
                Clear
              </button>
            ) : null}
            {withTime ? (
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="min-h-9 cursor-pointer rounded-control bg-brand px-4 text-[0.875rem] font-semibold text-on-brand"
              >
                Done
              </button>
            ) : null}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
