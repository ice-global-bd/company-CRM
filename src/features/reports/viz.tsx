"use client";
import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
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
      className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 hidden w-max max-w-56 -translate-x-1/2 rounded-control bg-ink px-2 py-1 text-[0.8125rem] font-medium leading-4 text-surface group-hover/mark:block group-focus/mark:block"
    >
      {children}
    </span>
  );
}

export function Legend({ items }: { items: [string, SeriesColor][] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[0.875rem] text-ink-2">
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
        "surface-card rise flex min-w-0 flex-col rounded-[1.25rem] p-5",
        className,
      )}
    >
      <figcaption className="mb-3">
        <span className="block text-[1.0625rem] font-bold text-navy">
          {title}
        </span>
        {note ? (
          <span className="text-[0.875rem] text-ink-2">{note}</span>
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
        <details className="mt-3 border-t border-line pt-2 text-[0.875rem]">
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
          className="group/mark relative grid grid-cols-[minmax(84px,34%)_1fr_auto] items-center gap-3 rounded-control py-1 text-[0.875rem] hover:bg-pale focus-visible:bg-pale"
        >
          <span className="truncate pl-1">{d.label}</span>
          <span className="relative h-3 rounded-full bg-neutral-bg">
            <span
              className="grow-x absolute inset-y-0 left-0 rounded-full"
              style={{
                width: `${(d.value / max) * 100}%`,
                background: "linear-gradient(90deg, var(--cat-1), var(--cat-3))",
              }}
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
            className="grid grid-cols-[minmax(84px,34%)_1fr_auto] items-center gap-3 py-1 text-[0.875rem]"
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
      <table className="w-full min-w-[460px] border-separate border-spacing-0.5 text-[0.875rem]">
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

/** Colour for the nth slice or row. */
export const cat = (i: number) => `var(--cat-${(i % 6) + 1})`;

function Empty() {
  return <p className="py-4 text-ink-2">— No records for this selection.</p>;
}

/** A donut (or, with `pie`, a solid pie) with a key. Slices draw in one after another. */
export function Donut({
  data,
  unit,
  pie,
}: {
  data: Datum[];
  unit: string;
  pie?: boolean;
}) {
  const used = data.filter((d) => d.value);
  const total = used.reduce((s, d) => s + d.value, 0);
  if (!total) return <Empty />;
  const r = pie ? 35 : 52;
  const c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative mx-auto size-40 shrink-0">
        <svg
          viewBox="0 0 140 140"
          className="size-full -rotate-90"
          role="img"
          aria-label={`${amount(total, unit)} in ${used.length} groups`}
        >
          {used.map((d, i) => {
            const len = (d.value / total) * c;
            const gap = used.length > 1 ? 1.5 : 0;
            const slice = (
              <circle
                key={d.label}
                cx="70"
                cy="70"
                r={r}
                fill="none"
                stroke={cat(i)}
                strokeWidth={pie ? 70 : 18}
                strokeDasharray={`${Math.max(len - gap, 0)} ${c}`}
                strokeDashoffset={-acc}
                className={pie ? "pie-seg" : "donut-seg"}
                style={{ ["--c" as string]: c, animationDelay: `${i * 120}ms` }}
              >
                <title>
                  {d.label}: {amount(d.value, unit)} ({share(d.value, total)})
                </title>
              </circle>
            );
            acc += len;
            return slice;
          })}
        </svg>
        {pie ? null : (
          <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-bold tabular-nums text-navy">
              {total}
            </span>
            <span className="text-[0.8125rem] text-ink-2">{unit}</span>
          </span>
        )}
      </div>
      <ul className="min-w-44 flex-1 space-y-1.5 text-[0.875rem]">
        {used.map((d, i) => (
          <li key={d.label} className="flex items-center gap-2">
            <span
              className="size-3 shrink-0 rounded-full"
              style={{ background: cat(i) }}
              aria-hidden
            />
            <span className="min-w-0 flex-1 truncate" title={d.label}>
              {d.label}
            </span>
            <span className="font-semibold tabular-nums">{d.value}</span>
            <span className="w-10 text-right tabular-nums text-ink-2">
              {share(d.value, total)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A smooth filled line over time. The line draws, then the fill opens. */
export function Area({ data, unit }: { data: Datum[]; unit: string }) {
  if (data.length < 2) return <Empty />;
  const W = 720;
  const H = 180;
  const max = Math.max(1, ...data.map((d) => d.value));
  const x = (i: number) => 10 + (i * (W - 20)) / (data.length - 1);
  const y = (v: number) => H - 8 - (v / max) * (H - 34);
  const line = data
    .map((d, i) => {
      if (!i) return `M ${x(0)} ${y(d.value)}`;
      const mid = (x(i - 1) + x(i)) / 2;
      return `C ${mid} ${y(data[i - 1]?.value ?? 0)} ${mid} ${y(d.value)} ${x(i)} ${y(d.value)}`;
    })
    .join(" ");
  const peak = data.findIndex((d) => d.value === max);
  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label={`${unit} over time, highest ${max}`}
      >
        <defs>
          <linearGradient id="area-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--cat-1)" stopOpacity="0.35" />
            <stop offset="100%" stopColor="var(--cat-1)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((t) => (
          <line
            key={t}
            x1="0"
            x2={W}
            y1={y(max * t)}
            y2={y(max * t)}
            stroke="var(--border-strong)"
            strokeDasharray="3 6"
          />
        ))}
        <path
          d={`${line} L ${x(data.length - 1)} ${H - 8} L ${x(0)} ${H - 8} Z`}
          fill="url(#area-fill)"
          style={{ animation: "reveal-x 1.4s ease-out backwards" }}
        />
        <path
          d={line}
          fill="none"
          stroke="var(--cat-1)"
          strokeWidth="3"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1"
          style={{ animation: "draw-line 1.4s ease-out backwards" }}
        />
        {data.map((d, i) => (
          <g key={d.label} className="dot">
            <circle cx={x(i)} cy={y(d.value)} r="14" fill="transparent" />
            <circle
              cx={x(i)}
              cy={y(d.value)}
              r={i === peak || i === data.length - 1 ? 5 : 3.5}
              stroke="var(--cat-1)"
              strokeWidth="2.5"
            />
            <title>
              {d.label}: {amount(d.value, unit)}
            </title>
            {d.value && (i === peak || i === data.length - 1) ? (
              <text
                x={x(i)}
                y={y(d.value) - 11}
                textAnchor="middle"
                fill="var(--text-primary)"
                className="text-[2rem] sm:text-[0.875rem]"
                fontWeight="700"
              >
                {d.value}
              </text>
            ) : null}
          </g>
        ))}
      </svg>
      <div className="mt-1 flex justify-between text-[0.8125rem] text-ink-2">
        <span>{data[0]?.label}</span>
        <span>{data[Math.floor(data.length / 2)]?.label}</span>
        <span>{data.at(-1)?.label}</span>
      </div>
    </div>
  );
}

/** Centred bars, one per stage in order: the shape of a pipeline. */
export function Funnel({ data, unit }: { data: Datum[]; unit: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const total = data.reduce((s, d) => s + d.value, 0);
  if (!total) return <Empty />;
  return (
    <ul className="space-y-1.5">
      {data.map((d, i) => (
        <li
          key={d.label}
          title={`${d.label}: ${amount(d.value, unit)} (${share(d.value, total)})`}
          className="flex items-center gap-3 text-[0.875rem]"
        >
          <span className="w-[30%] min-w-20 truncate text-right">{d.label}</span>
          <span className="flex h-7 flex-1 justify-center">
            <span
              className="grow-x h-full rounded-[10px]"
              style={{
                width: `${Math.max((d.value / max) * 100, 2)}%`,
                transformOrigin: "center",
                background: cat(i),
                animationDelay: `${i * 80}ms`,
              }}
            />
          </span>
          <span className="w-8 font-semibold tabular-nums">{d.value}</span>
        </li>
      ))}
    </ul>
  );
}

/** A half-circle dial for one share of a whole. */
export function Gauge({
  value,
  base,
  label,
  color = 0,
}: {
  value: number;
  base: number;
  label: string;
  color?: number;
}) {
  if (!base) return <Empty />;
  const c = Math.PI * 80;
  const arc = "M 20 100 A 80 80 0 0 1 180 100";
  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox="0 0 200 112"
        className="w-full max-w-72"
        role="img"
        aria-label={`${label}: ${value} of ${base}, ${share(value, base)}`}
      >
        <path
          d={arc}
          fill="none"
          stroke="var(--neutral-bg)"
          strokeWidth="20"
          strokeLinecap="round"
        />
        {value ? (
          <path
            d={arc}
            fill="none"
            stroke={cat(color)}
            strokeWidth="20"
            strokeLinecap="round"
            strokeDasharray={`${Math.min(value / base, 1) * c} ${c}`}
            className="pie-seg"
            style={{ ["--c" as string]: c }}
          />
        ) : null}
        <text
          x="100"
          y="96"
          textAnchor="middle"
          fill="var(--navy-ink)"
          fontSize="34"
          fontWeight="700"
        >
          {share(value, base)}
        </text>
      </svg>
      <p className="mt-1 text-[0.9375rem] text-ink-2">
        {label}: <strong className="text-ink">{value}</strong> of {base}
      </p>
    </div>
  );
}

/** Counts up to a number when it first shows; anything else is shown as it is. */
function CountUp({ value }: { value: ReactNode }) {
  const target = typeof value === "number" ? value : null;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (target === null) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(Math.max((now - start) / 900, 0), 1);
      setShown(Math.round(target * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return <>{target === null ? (value ?? "—") : shown.toLocaleString("en-US")}</>;
}

/** A report's headline figures: the first is filled navy, the rest are white cards. */
export function Kpis({
  items,
  className = "md:grid-cols-4",
}: {
  items: [string, ReactNode, string?, ("danger" | "info")?, string?][];
  className?: string;
}) {
  return (
    <div className={cn("grid grid-cols-2 gap-3", className)}>
      {items.map(([label, value, hint, tone, href], i) => {
        const Box = href ? Link : "div";
        return (
        <Box
          key={label}
          href={href as string}
          style={{ animationDelay: `${i * 70}ms` }}
          className={cn(
            "rise block min-w-0 rounded-[1.25rem] p-4",
            href && "transition-transform hover:-translate-y-0.5",
            i ? "surface-card" : "bg-[var(--navy-deep)] text-white",
          )}
        >
          <p
            className={cn(
              "text-[0.875rem] font-medium",
              i ? "text-ink-2" : "text-white/85",
            )}
          >
            {label}
          </p>
          <p
            className={cn(
              "mt-1 break-words text-[1.25rem] sm:text-[1.75rem] font-bold leading-tight tabular-nums",
              i ? (tone === "danger" ? "text-danger" : "text-navy") : "",
            )}
          >
            <CountUp value={value} />
          </p>
          {hint ? (
            <p
              className={cn(
                "text-[0.8125rem]",
                i ? "text-ink-2" : "text-white/75",
              )}
            >
              {hint}
            </p>
          ) : null}
        </Box>
        );
      })}
    </div>
  );
}
