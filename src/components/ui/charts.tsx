"use client";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { labelColor } from "@/config/colors";
import { EmptyState } from "./states";

/** Single-series horizontal bars. The labels and counts are the text alternative. */
export function BarList({
  data,
  label,
}: {
  data: { label: string; value: number }[];
  label: string;
}) {
  if (!data.some((d) => d.value))
    return <p className="py-4 text-ink-2">— No records for this period.</p>;
  const max = Math.max(...data.map((d) => d.value));
  return (
    <ul aria-label={label} className="space-y-2">
      {data.map((d) => (
        <li
          key={d.label}
          className="grid grid-cols-[minmax(90px,38%)_1fr_32px] items-center gap-2 text-xs"
        >
          <span className="truncate" title={d.label}>
            {d.label}
          </span>
          <span
            className="h-3 overflow-hidden rounded-full bg-neutral-bg"
            aria-hidden
          >
            <span
              className="grow-x block h-full rounded-full bg-navy"
              style={{
                width: `${(d.value / max) * 100}%`,
                background: labelColor(d.label),
              }}
            />
          </span>
          <span className="text-right font-semibold tabular-nums">
            {d.value}
          </span>
        </li>
      ))}
    </ul>
  );
}

export interface Series {
  key: string;
  label: string;
  color: "navy" | "gold";
}

const colors = { navy: "var(--navy-ink)", gold: "var(--brand-gold)" };
const tick = { fontSize: "0.875rem", fill: "var(--text-secondary)" };

/** Grouped columns with a table alternative. */
export function ColumnChart({
  data,
  series,
  label,
}: {
  data: Record<string, string | number>[];
  series: Series[];
  label: string;
}) {
  if (!data.length)
    return (
      <EmptyState
        title="No data to chart"
        text="Figures appear when the data source supplies them."
      />
    );
  return (
    <figure className="min-w-0">
      <figcaption className="sr-only">{label}</figcaption>
      <div className="h-64" aria-hidden>
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 300, height: 256 }}
        >
          <BarChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
            <CartesianGrid vertical={false} stroke="var(--border-strong)" />
            <XAxis dataKey="label" tick={tick} />
            <YAxis
              tick={tick}
              width={68}
              allowDecimals={false}
              tickFormatter={(v: number) => v.toLocaleString("en-US")}
            />
            <Tooltip
              cursor={{ fill: "var(--brand-pale)" }}
              contentStyle={{
                background: "var(--surface)",
                borderColor: "var(--border-strong)",
                color: "var(--text-primary)",
              }}
            />
            {series.length > 1 ? (
              <Legend
                wrapperStyle={{ fontSize: "0.875rem" }}
                // Gold words on white are too faint to read; the square keeps the colour.
                formatter={(name) => <span className="text-ink">{name}</span>}
              />
            ) : null}
            {series.map((s) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.label}
                fill={colors[s.color]}
                radius={[8, 8, 0, 0]}
                maxBarSize={36}
                isAnimationActive="auto"
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-xs">
        <summary className="cursor-pointer font-semibold text-navy">
          Show data as a table
        </summary>
        <div className="overflow-x-auto">
          <table className="mt-2 w-full">
            <thead>
              <tr className="bg-page text-left">
                <th className="px-2 py-1">Item</th>
                {series.map((s) => (
                  <th key={s.key} className="px-2 py-1 text-right">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((row) => (
                <tr key={String(row.label)} className="border-t border-line">
                  <td className="px-2 py-1">{row.label}</td>
                  {series.map((s) => (
                    <td
                      key={s.key}
                      className="px-2 py-1 text-right tabular-nums"
                    >
                      {Number(row[s.key] ?? 0).toLocaleString("en-US")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
