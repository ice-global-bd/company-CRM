"use client";
import { Info, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Tabs as RadixTabs } from "radix-ui";
import type { ReactNode } from "react";
import type { Tone } from "@/data/types";
import { cn, EMPTY, formatDateTime } from "@/lib/format";
import { toneClass } from "./badge";

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-xs font-bold uppercase tracking-[0.11em] text-navy">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-[22px] font-bold leading-8 md:text-[30px] md:leading-[38px]">
          {title}
        </h1>
        {subtitle ? (
          <p className="text-ink-2 max-sm:hidden">{subtitle}</p>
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
        "min-w-0 rounded-2xl bg-surface p-4 shadow-card md:rounded-card md:p-5",
        className,
      )}
    >
      {title || action ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold leading-[26px]">{title}</h2>
          {action}
        </div>
      ) : null}
      {children}
      {footer ? (
        <div className="mt-3 border-t border-line pt-3 text-[13px] text-ink-2">
          {footer}
        </div>
      ) : null}
    </section>
  );
}

export function StatCard({
  label,
  value,
  icon: Icon,
  tone = "info",
  hint,
  href,
  definition,
  tinted,
}: {
  label: string;
  value?: ReactNode;
  icon: LucideIcon;
  tone?: Tone;
  hint?: string;
  href?: string;
  definition?: string;
  tinted?: boolean;
}) {
  const body = (
    <>
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-full sm:size-14",
          toneClass[tone],
        )}
      >
        <Icon className="size-5 sm:size-6" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="flex items-center gap-1 text-[13px] text-ink-2">
          {label}
          {definition ? (
            <span title={definition}>
              <Info className="size-3.5" aria-hidden />
              <span className="sr-only">{definition}</span>
            </span>
          ) : null}
        </span>
        <span className="block break-words text-[22px] font-bold leading-8 tabular-nums sm:text-[26px] sm:leading-9 2xl:text-[32px]">
          {value ?? EMPTY}
        </span>
        {hint ? <span className="block text-xs text-ink-2">{hint}</span> : null}
      </span>
    </>
  );
  const box = cn(
    "pressable flex min-w-0 items-center gap-2.5 rounded-2xl p-3 shadow-card sm:gap-3 sm:rounded-card sm:p-4",
    tinted ? toneClass[tone].split(" ")[0] : "bg-surface",
  );
  return href ? (
    <Link href={href} className={cn(box, "hover:shadow-raised")}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

export const StatGrid = ({ children }: { children: ReactNode }) => (
  <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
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
        "flex flex-wrap items-center gap-3 rounded-card px-4 py-3 text-[13px]",
        toneClass[tone],
      )}
    >
      <Icon className="size-5 shrink-0" aria-hidden />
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
          <dt className="text-xs font-semibold text-ink-2">{label}</dt>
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
          <div className="text-[13px] text-ink-2">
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
            className="min-h-11 shrink-0 cursor-pointer border-b-[3px] border-transparent px-3 text-[14px] font-semibold text-ink-2 data-[state=active]:border-gold data-[state=active]:text-ink"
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
    <fieldset className="inline-flex flex-wrap border border-navy">
      <legend className="sr-only">{label}</legend>
      {options.map(([id, text]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={cn(
            "min-h-9 cursor-pointer px-3 text-[13px] font-semibold pointer-coarse:min-h-11",
            value === id
              ? "bg-brand text-on-brand"
              : "bg-surface text-navy hover:bg-pale",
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
    <label className="inline-flex items-center gap-1.5 text-[13px]">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-9 max-w-48 rounded-control border border-line-3 bg-surface px-2 pointer-coarse:min-h-11"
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
