"use client";
import { Info, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Tabs as RadixTabs } from "radix-ui";
import { type ReactNode, useEffect, useRef, useState } from "react";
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
    <header className="title-panel on-navy mb-4 flex flex-wrap items-center justify-between gap-3 rounded-card px-5 py-4 md:px-6 md:py-5">
      <div className="min-w-0 flex-1 basis-60">
        <h1 className="text-2xl font-bold leading-8 md:text-3xl md:leading-9">
          {title}
        </h1>
        {subtitle ? (
          <p className="text-sm opacity-90 max-sm:hidden">{subtitle}</p>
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
        "surface-card min-w-0 rounded-card bg-surface p-5",
        className,
      )}
    >
      {title || action ? (
        <div className="mb-3 flex min-h-8 flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold leading-6 text-navy">
            {title}
          </h2>
          {action}
        </div>
      ) : null}
      {children}
      {footer ? (
        <div className="mt-3 border-t border-line pt-3 text-xs text-ink-2">
          {footer}
        </div>
      ) : null}
    </section>
  );
}

/** One figure in a `StatGrid`. Filled red or amber only when it is not zero and needs action. */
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
  const alert =
    (tone === "danger" || tone === "warning") && value ? tone : undefined;
  const body = (
    <>
      <span className="flex items-center gap-1 text-xs text-ink-2">
        {label}
        {definition ? (
          <span title={definition}>
            <Info className="size-3.5" aria-hidden />
            <span className="sr-only">{definition}</span>
          </span>
        ) : null}
      </span>
      <span
        className="block break-words text-xl font-bold leading-tight tracking-[-0.02em] text-navy tabular-nums sm:text-2xl"
      >
        {value ?? EMPTY}
      </span>
      {hint ? <span className="block text-xs text-ink-2">{hint}</span> : null}
    </>
  );
  const box = "stat-tile rise block min-w-0 rounded-card p-4";
  return href ? (
    <Link
      href={href}
      data-alert={alert}
      className={cn(box, "pressable transition-transform hover:-translate-y-0.5")}
    >
      {body}
    </Link>
  ) : (
    <div data-alert={alert} className={box}>
      {body}
    </div>
  );
}

/** A row of figure tiles, as many across as fit. */
export const StatGrid = ({
  children,
  className = "md:grid-cols-[repeat(auto-fit,minmax(11.5rem,1fr))]",
}: {
  children: ReactNode;
  className?: string;
}) => <div className={cn("grid grid-cols-2 gap-3", className)}>{children}</div>;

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
        "flex flex-wrap items-center gap-3 rounded-control px-4 py-3 text-xs",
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
          <div className="text-xs text-ink-2">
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
      <RadixTabs.List className="pill-tabs quiet no-scrollbar">
        {items.map((t) => (
          <RadixTabs.Trigger
            key={t.id}
            value={t.id}
            className="pill-tab"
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

/** Links to the sections below, kept in view. The chosen one follows the reader's scrolling. */
export function JumpLinks({
  label,
  items,
}: {
  label: string;
  items: [id: string, label: string][];
}) {
  const nav = useRef<HTMLElement>(null);
  const [chosen, setChosen] = useState("");
  const jumping = useRef(false);
  const ids = items.map(([id]) => id).join(" ");
  const current = ids.split(" ").includes(chosen) ? chosen : items[0]?.[0];

  useEffect(() => {
    const follow = () => {
      if (jumping.current || !nav.current) return;
      // A jump stops a section up to 38px below the bar (scroll-mt-36, on a phone).
      const line = nav.current.getBoundingClientRect().bottom + 40;
      const page = document.documentElement;
      const found = ids.split(" ").filter((id) => document.getElementById(id));
      const atEnd =
        scrollY > 0 && scrollY + innerHeight >= page.scrollHeight - 2;
      const passed = found.filter(
        (id) =>
          (document.getElementById(id)?.getBoundingClientRect().top ?? 0) <=
          line,
      );
      setChosen((atEnd ? found : passed).at(-1) ?? "");
    };
    // After a click the highlight goes straight to that link, not through those on the way.
    const release = () => {
      jumping.current = false;
    };
    follow();
    window.addEventListener("scroll", follow, { passive: true });
    window.addEventListener("scrollend", release);
    window.addEventListener("wheel", release, { passive: true });
    window.addEventListener("touchmove", release, { passive: true });
    return () => {
      window.removeEventListener("scroll", follow);
      window.removeEventListener("scrollend", release);
      window.removeEventListener("wheel", release);
      window.removeEventListener("touchmove", release);
    };
  }, [ids]);

  // On a narrow screen the chosen link may be off to the side.
  // biome-ignore lint/correctness/useExhaustiveDependencies: run again for each chosen link
  useEffect(() => {
    const row = nav.current;
    const tab = row?.querySelector<HTMLElement>('[aria-current="true"]');
    if (row && tab)
      row.scrollTo({
        left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  }, [current]);

  return (
    <nav
      ref={nav}
      aria-label={label}
      className="jump-links app-chrome no-scrollbar !sticky top-[calc(56px+env(safe-area-inset-top))] z-20 pill-tabs quiet lg:top-[92px]"
    >
      {items.map(([id, text]) => (
        <a
          key={id}
          href={`#${id}`}
          aria-current={id === current ? "true" : undefined}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey) return;
            jumping.current = true;
            setChosen(id);
          }}
          className="pill-tab flex items-center"
        >
          {text}
        </a>
      ))}
    </nav>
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
    <fieldset className="pill-tabs quiet no-scrollbar">
      <legend className="sr-only">{label}</legend>
      {options.map(([id, text]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className="pill-tab"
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
    <label className="inline-flex items-center gap-1.5 text-xs">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-11 max-w-60 whitespace-nowrap rounded-control border border-line-2 bg-surface px-3"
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
