import type { ReactNode } from "react";
import { cn, dayKey } from "@/lib/format";

export function shiftMonth(month: string, by: number) {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + by, 15)).toISOString().slice(0, 7);
}

/** Month calendar (Monday first). Phones show a list of days that have items. */
export function MonthGrid({
  month,
  render,
}: {
  month: string;
  render: (day: string) => ReactNode[];
}) {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const days = Array.from(
    { length },
    (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`,
  );
  const today = dayKey(new Date());
  const busy = days.map((d) => [d, render(d)] as const);
  return (
    <>
      <div className="hidden grid-cols-7 gap-px bg-line-2 p-px md:grid">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d} className="bg-page px-2 py-1 text-[0.8125rem] font-semibold">
            {d}
          </div>
        ))}
        {Array.from({ length: lead }, (_, i) => `blank-${i}`).map((k) => (
          <div key={k} className="bg-light" />
        ))}
        {busy.map(([day, items]) => (
          <div key={day} className="min-h-24 min-w-0 space-y-1 bg-surface p-1">
            <span
              className={cn(
                "inline-block rounded-full px-1.5 text-[0.8125rem] font-semibold",
                day === today && "bg-gold text-on-gold",
              )}
            >
              {Number(day.slice(8))}
            </span>
            {items}
          </div>
        ))}
      </div>
      <ul className="space-y-3 md:hidden">
        {busy
          .filter(([, items]) => items.length)
          .map(([day, items]) => (
            <li key={day}>
              <p className="text-[0.875rem] font-bold">
                {new Intl.DateTimeFormat("en-GB", {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                }).format(new Date(`${day}T12:00:00Z`))}
              </p>
              <div className="space-y-1">{items}</div>
            </li>
          ))}
        {!busy.some(([, items]) => items.length) ? (
          <li className="text-ink-2">Nothing this month.</li>
        ) : null}
      </ul>
    </>
  );
}
