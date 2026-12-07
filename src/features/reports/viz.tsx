"use client";
import type { ReactNode } from "react";
import { cn } from "@/lib/format";

/**
 * Report charts. One hue shows magnitude; the blue/amber pair (validated for
 * both themes) shows two series; grey shows a remainder. Every chart has a
 * tooltip per mark, visible counts and a table alternative.
 */
export const seriesClass = {
  first: "bg-chart-1",
  second: "bg-chart-2",
  rest: "bg-chart-rest",
};
export type SeriesColor = keyof typeof seriesClass;

/** "1 enquiry", "2 enquiries". */
const amount = (value: number, unit: string) =>
  `${value} ${value === 1 ? unit.replace(/ies$/, "y").replace(/s$/, "") : unit}`;

export const share = (value: number, base: number) =>
  base ? `${Math.round((value / base) * 100)}%` : "—";

function Tip({ children }: { children: ReactNode }) {
  return (
    <span
      role="tooltip"
      className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 hidden w-max max-w-56 -translate-x-1/2 rounded-control bg-ink px-2 py-1 text-xs font-medium leading-4 text-surface group-hover/mark:block group-focus/mark:block"
    >
      {children}
    </span>
  );
}

export function Legend({ items }: { items: [string, SeriesColor][] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[0.8125rem] text-ink-2">
      {items.map(([label, color]) => (
        <li key={label} className="flex items-center gap-1.5">
          <span className={cn("size-2.5 rounded-[2px]", seriesClass[color])} />
          {label}
        </li>
      ))}
    </ul>
  );
}

export function Panel({
  title,
  note,
  table,
  className,
  children,
}: {
  title: string;
  note?: string;
  table?: { head: string[]; rows: (string | number)[][] };
  className?: string;
  children: ReactNode;
}) {
  const empty = table && !table.rows.length;
  return (
    <figure
      className={cn(
        "flex min-w-0 flex-col rounded-card bg-surface p-4 shadow-card",
        className,
      )}
    >
      <figcaption className="mb-3">
        <span className="block text-[0.9375rem] font-semibold">{title}</span>
        {note ? (
          <span className="text-[0.8125rem] text-ink-2">{note}</span>
        ) : null}
      </figcaption>
      <div className="min-w-0 flex-1">
        {empty ? (
          <p className="text-ink-2">— No records for this selection.</p>
        ) : (
          children
        )}
      </div>
      {table && !empty ? (
        <details className="mt-3 border-t border-line pt-2 text-[0.8125rem]">
          <summary className="cursor-pointer font-semibold text-navy">
            Data table
          </summary>
          <div className="overflow-x-auto">
            <table className="mt-2 w-full">
              <thead>
                <tr className="border-b border-line-2 text-left text-ink-2">
                  {table.head.map((h, i) => (
                    <th
                      key={h}
                      className={cn(
                        "py-1 pr-3 font-medium",
                        i > 0 && "text-right",
                      )}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((row) => (
                  <tr
                    key={String(row[0])}
                    className="border-b border-line last:border-0"
                  >
                    {row.map((cell, i) => (
                      <td
                        key={table.head[i]}
                        className={cn(
                          "py-1 pr-3",
                          i > 0 && "text-right tabular-nums",
                        )}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}
    </figure>
  );
}

export interface Datum {
  label: string;
  value: number;
}

/** Ranked or ordered horizontal bars with the count and its share of the base. */
export function Bars({
  data,
  base,
  unit,
}: {
  data: Datum[];
  base?: number;
  unit: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="space-y-1">
      {data.map((d) => (
        <li
          key={d.label}
          // biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users reach the same tooltip
          tabIndex={0}
          className="group/mark relative grid grid-cols-[minmax(84px,34%)_1fr_auto] items-center gap-3 rounded-control py-1 text-[0.8125rem] hover:bg-pale focus-visible:bg-pale"
        >
          <span className="truncate pl-1">{d.label}</span>
          <span className="relative h-3 border-l border-line-3">
            <span
              className="absolute inset-y-0 left-0 rounded-r-[4px] bg-chart-1"
              style={{ width: `${(d.value / max) * 100}%` }}
            />
          </span>
          <span className="min-w-16 pr-1 text-right tabular-nums">
            <span className="font-semibold">{d.value}</span>
            {base ? (
              <span className="ml-1.5 text-ink-2">{share(d.value, base)}</span>
            ) : null}
          </span>
          <Tip>
            {d.label}: {amount(d.value, unit)}
            {base ? ` (${share(d.value, base)} of ${base})` : ""}
          </Tip>
        </li>
      ))}
    </ul>
  );
}

export interface StackRow {
  label: string;
  parts: number[];
}

/** Stacked bars on a shared scale, with a 2px gap between segments. */
export function Stacked({
  rows,
  series,
}: {
  rows: StackRow[];
  series: [string, SeriesColor][];
}) {
  const total = (r: StackRow) => r.parts.reduce((a, b) => a + b, 0);
  const max = Math.max(1, ...rows.map(total));
  return (
    <div className="space-y-3">
      <Legend items={series} />
      <ul className="space-y-1">
        {rows.map((r) => (
          <li
            key={r.label}
            className="grid grid-cols-[minmax(84px,34%)_1fr_auto] items-center gap-3 py-1 text-[0.8125rem]"
          >
            <span className="truncate pl-1">{r.label}</span>
            <span className="flex h-3 gap-0.5 border-l border-line-3">
              {r.parts.map((value, i) => {
                const [name, color] = series[i] as [string, SeriesColor];
                return value ? (
                  <span
                    key={name}
                    // biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users reach the same tooltip
                    tabIndex={0}
                    className={cn(
                      "group/mark relative block h-full last:rounded-r-[4px] hover:brightness-110",
                      seriesClass[color],
                    )}
                    style={{ width: `${(value / max) * 100}%` }}
                  >
                    <Tip>
                      {r.label}, {name.toLowerCase()}: {value} of {total(r)}
                    </Tip>
                  </span>
                ) : null;
              })}
            </span>
            <span className="min-w-8 pr-1 text-right font-semibold tabular-nums">
              {total(r)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const stackedTable = (
  first: string,
  rows: StackRow[],
  series: [string, SeriesColor][],
) => ({
  head: [first, ...series.map(([name]) => name), "Total"],
  rows: rows.map((r) => [
    r.label,
    ...r.parts,
    r.parts.reduce((a, b) => a + b, 0),
  ]),
});

/** One bar showing how a whole divides, with every part named and counted. */
export function ShareBar({
  parts,
}: {
  parts: [string, number, SeriesColor][];
}) {
  const base = parts.reduce((sum, [, v]) => sum + v, 0);
  if (!base)
    return <p className="text-ink-2">— No records for this selection.</p>;
  return (
    <div className="space-y-3">
      <div className="flex h-6 gap-0.5">
        {parts.map(([label, value, color]) =>
          value ? (
            <span
              key={label}
              // biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users reach the same tooltip
              tabIndex={0}
              className={cn(
                "group/mark relative block h-full first:rounded-l-[4px] last:rounded-r-[4px] hover:brightness-110",
                seriesClass[color],
              )}
              style={{ width: `${(value / base) * 100}%` }}
            >
              <Tip>
                {label}: {value} of {base}
              </Tip>
            </span>
          ) : null,
        )}
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {parts.map(([label, value, color]) => (
          <div key={label}>
            <dt className="flex items-center gap-1.5 text-[0.8125rem] text-ink-2">
              <span
                className={cn("size-2.5 rounded-[2px]", seriesClass[color])}
              />
              {label}
            </dt>
            <dd className="text-xl font-semibold tabular-nums">
              {value}
              <span className="ml-1.5 text-[0.8125rem] font-normal text-ink-2">
                {share(value, base)}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Columns over time. Only the tallest and latest columns carry a number. */
export function Columns({ data, unit }: { data: Datum[]; unit: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const peak = data.findIndex((d) => d.value === max);
  return (
    <div>
      <ol className="flex h-40 items-end gap-0.5 border-b border-line-3 pt-5">
        {data.map((d, i) => (
          <li
            key={d.label}
            // biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users reach the same tooltip
            tabIndex={0}
            className="group/mark relative flex h-full min-w-0 flex-1 flex-col items-center justify-end hover:bg-pale focus-visible:bg-pale"
          >
            {d.value && (i === peak || i === data.length - 1) ? (
              <span className="text-xs font-semibold tabular-nums">
                {d.value}
              </span>
            ) : null}
            <span
              className="w-full max-w-6 rounded-t-[4px] bg-chart-1"
              style={{ height: `${(d.value / max) * 100}%` }}
            />
            <Tip>
              {d.label}: {amount(d.value, unit)}
            </Tip>
          </li>
        ))}
      </ol>
      <div className="mt-1 flex justify-between text-xs text-ink-2">
        <span>{data[0]?.label}</span>
        <span>{data[Math.floor(data.length / 2)]?.label}</span>
        <span>{data.at(-1)?.label}</span>
      </div>
    </div>
  );
}

/** Counts in a grid; deeper tint means more. The number is always printed. */
export function Heat({
  corner,
  columns,
  rows,
}: {
  corner: string;
  columns: string[];
  rows: { label: string; values: number[] }[];
}) {
  const max = columns.map((_, i) =>
    Math.max(1, ...rows.map((r) => r.values[i] ?? 0)),
  );
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[460px] border-separate border-spacing-0.5 text-[0.8125rem]">
        <thead>
          <tr className="text-ink-2">
            <th className="px-2 py-1 text-left font-medium">{corner}</th>
            {columns.map((c) => (
              <th key={c} className="px-2 py-1 text-center font-medium">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row" className="px-2 py-2 text-left font-medium">
                {r.label}
              </th>
              {r.values.map((v, i) => (
                <td
                  key={columns[i]}
                  title={`${r.label}, ${columns[i]}: ${v}`}
                  className="rounded-control text-center font-semibold tabular-nums"
                  style={{
                    // Capped so the number stays readable on the tint in both themes.
                    background: `color-mix(in srgb, var(--chart-1) ${v ? 10 + (v / (max[i] ?? 1)) * 28 : 0}%, var(--surface))`,
                  }}
                >
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
