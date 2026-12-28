"use client";
import { Info, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Tabs as RadixTabs } from "radix-ui";
import type { ReactNode } from "react";
import type { Tone } from "@/data/types";
import { cn, EMPTY, formatDateTime } from "@/lib/format";
import { toneClass } from "./badge";

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="title-panel on-navy mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[1.25rem] px-5 py-4 md:px-6 md:py-5">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold leading-8 md:text-[1.875rem] md:leading-9">
          {title}
        </h1>
        {subtitle ? (
          <p className="text-[0.9375rem] opacity-90 max-sm:hidden">{subtitle}</p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </header>
  );
}

export function Card({
  title,
  action,
  footer,
  children,
  className,
}: {
  title?: ReactNode;
  action?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "surface-card min-w-0 rounded-[1.25rem] bg-surface p-5",
        className,
      )}
    >
      {title || action ? (
        <div className="mb-3 flex min-h-8 flex-wrap items-center justify-between gap-2">
          <h2 className="text-[1.125rem] font-bold leading-6 text-navy">
            {title}
          </h2>
          {action}
        </div>
      ) : null}
      {children}
      {footer ? (
        <div className="mt-3 border-t border-line pt-3 text-[0.875rem] text-ink-2">
          {footer}
        </div>
      ) : null}
    </section>
  );
}

/** One figure in a `StatGrid`. Colour appears only when the figure needs action. */
export function StatCard({
  label,
  value,
  tone,
  hint,
  href,
  definition,
}: {
  label: string;
  value?: ReactNode;
  tone?: Tone;
  hint?: string;
  href?: string;
  definition?: string;
}) {
  const alert = tone === "danger" && !!value;
  const body = (
    <>
      <span className="flex items-center gap-1 text-[0.875rem] text-ink-2">
        {label}
        {definition ? (
          <span title={definition}>
            <Info className="size-3.5" aria-hidden />
            <span className="sr-only">{definition}</span>
          </span>
        ) : null}
      </span>
      <span
        className={cn(
          "block break-words text-[1.5rem] font-semibold leading-8 tracking-[-0.02em] tabular-nums md:text-[1.75rem] md:leading-9",
          alert && "text-danger",
        )}
      >
        {value ?? EMPTY}
      </span>
      {hint ? <span className="block text-[0.8125rem] text-ink-2">{hint}</span> : null}
    </>
  );
  // Neighbouring edges overlap into single dividing lines.
  const box =
    "block min-w-0 bg-surface px-4 py-3 shadow-[0_0_0_1px_var(--card-edge)]";
  return href ? (
    <Link href={href} className={cn(box, "pressable hover:bg-pale")}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

/** Figures share one ruled panel, like a summary line, not separate tiles. */
export const StatGrid = ({ children }: { children: ReactNode }) => (
  <div className="surface-card grid grid-cols-2 gap-px overflow-hidden rounded-[1.25rem] bg-surface md:grid-cols-4">
    {children}
  </div>
);

export function Notice({
  tone = "info",
  icon: Icon = Info,
  children,
  action,
}: {
  tone?: Tone;
  icon?: LucideIcon;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-control px-4 py-3 text-[0.875rem]",
        toneClass[tone],
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
      {action}
    </div>
  );
}

export function DetailList({
  items,
  columns = 2,
}: {
  items: [string, ReactNode][];
  columns?: 1 | 2;
}) {
  return (
    <dl
      className={cn("grid gap-x-6 gap-y-3", columns === 2 && "md:grid-cols-2")}
    >
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-[0.8125rem] font-semibold text-ink-2">{label}</dt>
          <dd className="break-words">{value || "Not provided"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Timeline({
  items,
}: {
  items: { id: string; title: ReactNode; at: string; meta?: ReactNode }[];
}) {
  if (!items.length) return <p className="text-ink-2">No activity yet.</p>;
  return (
    <ol className="ml-1.5 border-l-2 border-line-2">
      {items.map((i) => (
        <li key={i.id} className="relative pb-4 pl-5 last:pb-0">
          <span
            className="absolute -left-[7px] top-1.5 size-3 rounded-full bg-gold"
            aria-hidden
          />
          <div className="font-medium">{i.title}</div>
          <div className="text-[0.875rem] text-ink-2">
            {formatDateTime(i.at)}
            {i.meta ? <> · {i.meta}</> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

export interface TabItem {
  id: string;
  label: string;
  content: ReactNode;
}

export function Tabs({
  items,
  value,
  onChange,
  initial,
}: {
  items: TabItem[];
  value?: string;
  onChange?: (id: string) => void;
  initial?: string;
}) {
  return (
    <RadixTabs.Root
      value={value}
      onValueChange={onChange}
      defaultValue={value ? undefined : (initial ?? items[0]?.id)}
      className="min-w-0"
    >
      <RadixTabs.List className="no-scrollbar flex gap-1 overflow-x-auto border-b border-line-2">
        {items.map((t) => (
          <RadixTabs.Trigger
            key={t.id}
            value={t.id}
            className="min-h-11 shrink-0 cursor-pointer border-b-[3px] border-transparent px-3 text-[0.875rem] font-semibold text-ink-2 data-[state=active]:border-gold data-[state=active]:text-ink"
          >
            {t.label}
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>
      {items.map((t) => (
        <RadixTabs.Content key={t.id} value={t.id} className="space-y-4 pt-4">
          {t.content}
        </RadixTabs.Content>
      ))}
    </RadixTabs.Root>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="inline-flex flex-wrap gap-1 rounded-control border border-line-2 bg-surface p-1">
      <legend className="sr-only">{label}</legend>
      {options.map(([id, text]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={cn(
            "min-h-9 cursor-pointer rounded-[0.5rem] px-3 text-[0.875rem] font-semibold pointer-coarse:min-h-11",
            value === id
              ? "bg-brand text-on-brand"
              : "text-navy hover:bg-pale",
          )}
        >
          {text}
        </button>
      ))}
    </fieldset>
  );
}

export function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: [string, string][] | string[];
  onChange: (v: string) => void;
}) {
  const list = options.map((o) =>
    typeof o === "string" ? ([o, o] as [string, string]) : o,
  );
  return (
    <label className="inline-flex items-center gap-1.5 text-[0.875rem]">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-11 max-w-48 rounded-control border border-line-2 bg-surface px-3"
      >
        <option value="">{label}: All</option>
        {list.map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}
