"use client";
import { BookOpenCheck, Search } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Notice, PageHeader, Segmented } from "@/components/ui/card";
import { roleLabels } from "@/config/lists";
import { usePreferences } from "@/data/preferences";
import { cn } from "@/lib/format";
import { type GuideTopic, guideGroups, guideTopics } from "./content";
import shotData from "./shots.json";

const forRole = (topic: GuideTopic, role: string) =>
  !topic.who.length || topic.who.includes(role as GuideTopic["who"][number]);

const text = (t: GuideTopic) =>
  [t.title, t.summary, ...(t.steps ?? []), ...(t.notes ?? []), t.group]
    .join(" ")
    .toLowerCase();

interface Shot {
  src: string;
  width: number;
  height: number;
  alt: string;
  /** Position and size in percent of the picture. */
  marks: { x: number; y: number; w: number; h: number; label: string }[];
}

const shots = shotData as Record<string, Shot>;

/**
 * A picture of the screen with numbered boxes, and the same numbers listed
 * underneath saying what to click, read or type. Pictures come from
 * scripts/guide-screenshots.mjs.
 */
function Screenshot({ shot }: { shot: Shot }) {
  const [active, setActive] = useState<number | null>(null);
  return (
    <figure className="space-y-3">
      <div className="relative overflow-hidden rounded-card border border-line-2 bg-page">
        <Image
          src={shot.src}
          alt={shot.alt}
          width={shot.width}
          height={shot.height}
          unoptimized
          loading="lazy"
          className="block h-auto w-full"
        />
        {shot.marks.map((m, i) => (
          <span
            key={m.label}
            aria-hidden
            className={cn(
              "pointer-events-none absolute rounded-[4px] border-2 transition-colors",
              active === i
                ? "border-red bg-red/10"
                : "border-gold shadow-[0_0_0_1px_rgb(0_0_0/35%)]",
            )}
            style={{
              left: `calc(${m.x}% - 3px)`,
              top: `calc(${m.y}% - 3px)`,
              width: `calc(${m.w}% + 6px)`,
              height: `calc(${m.h}% + 6px)`,
            }}
          >
            <span
              className={cn(
                "absolute -left-3.5 -top-3.5 flex size-6 items-center justify-center rounded-full text-[0.8125rem] font-bold shadow-overlay",
                active === i ? "bg-red text-on-brand" : "bg-gold text-on-gold",
              )}
            >
              {i + 1}
            </span>
          </span>
        ))}
      </div>
      <figcaption>
        <ol className="grid grid-cols-1 gap-1.5 md:grid-cols-2">
          {shot.marks.map((m, i) => (
            <li
              key={m.label}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              className="flex items-start gap-2"
            >
              <span
                aria-hidden
                className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-gold text-[0.8125rem] font-bold text-on-gold"
              >
                {i + 1}
              </span>
              <span>
                <span className="sr-only">{i + 1}. </span>
                {m.label}
              </span>
            </li>
          ))}
        </ol>
        <a
          href={shot.src}
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-block text-[0.8125rem] font-semibold text-navy underline"
        >
          Open the picture full size
        </a>
      </figcaption>
    </figure>
  );
}

function Topic({ topic, open }: { topic: GuideTopic; open: boolean }) {
  return (
    <details
      id={topic.id}
      open={open}
      className="group scroll-mt-24 rounded-card bg-surface shadow-card"
    >
      <summary className="flex min-h-12 cursor-pointer items-start justify-between gap-3 px-4 py-3">
        <span>
          <span className="block font-semibold">{topic.title}</span>
          <span className="block text-[0.875rem] text-ink-2">
            {topic.summary}
          </span>
        </span>
        <span
          aria-hidden
          className="mt-1 shrink-0 text-navy transition-transform group-open:rotate-90"
        >
          ›
        </span>
      </summary>
      <div className="space-y-3 border-t border-line px-4 py-3">
        {topic.steps?.length ? (
          <ol className="list-decimal space-y-1.5 pl-5">
            {topic.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        ) : null}
        {topic.notes?.length ? (
          <ul className="list-disc space-y-1 pl-5 text-ink-2">
            {topic.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        ) : null}
        {topic.shot && shots[topic.shot] ? (
          <Screenshot shot={shots[topic.shot] as Shot} />
        ) : null}
        <div className="flex flex-wrap items-center gap-2 text-[0.8125rem] text-ink-2">
          {topic.who.length ? (
            <>
              For:
              {topic.who.map((r) => (
                <Badge key={r}>{roleLabels[r]}</Badge>
              ))}
            </>
          ) : (
            <Badge>Everyone</Badge>
          )}
          {topic.link ? (
            <Link
              href={topic.link.href}
              className="ml-auto font-semibold text-navy underline"
            >
              {topic.link.label}
            </Link>
          ) : null}
        </div>
      </div>
    </details>
  );
}

export function Guide() {
  const { role } = usePreferences();
  const [scope, setScope] = useState<"mine" | "all">("mine");
  const [term, setTerm] = useState("");
  const [hash, setHash] = useState("");
  useEffect(() => {
    const read = () => setHash(window.location.hash.slice(1));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  const q = term.trim().toLowerCase();
  const shown = useMemo(
    () =>
      guideTopics.filter(
        (t) =>
          (scope === "all" || forRole(t, role) || t.id === hash) &&
          (!q || q.split(/\s+/).every((word) => text(t).includes(word))),
      ),
    [scope, role, q, hash],
  );
  const groups = guideGroups.filter((g) => shown.some((t) => t.group === g));

  return (
    <>
      <PageHeader
        title="How to use the CRM"
        subtitle="Step-by-step help for every part of the CRM, in plain words."
      />
      <div className="space-y-4">
        <Notice icon={BookOpenCheck}>
          New here? Start with <b>Getting started</b>. Search for what you want
          to do, such as &quot;add lead&quot;, &quot;refund&quot; or
          &quot;WhatsApp&quot;. Click a topic to open its steps.
        </Notice>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-0 flex-1 basis-64">
            <span className="sr-only">Search the guide</span>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-2"
              aria-hidden
            />
            <input
              type="search"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="What do you want to do?"
              className="control !pl-9"
            />
          </label>
          <Segmented
            label="Topics shown"
            value={scope}
            options={[
              ["mine", `For ${roleLabels[role]}`],
              ["all", "Everything"],
            ]}
            onChange={setScope}
          />
        </div>
        <nav aria-label="Guide sections" className="flex flex-wrap gap-2">
          {groups.map((g) => (
            <a
              key={g}
              href={`#group-${g.replace(/\W+/g, "-").toLowerCase()}`}
              className="rounded-full bg-surface px-3 py-1 text-[0.875rem] font-semibold text-navy shadow-card hover:bg-pale"
            >
              {g}
            </a>
          ))}
        </nav>
        {groups.length ? null : (
          <p className="text-ink-2">
            Nothing matches. Try other words, or choose Everything.
          </p>
        )}
        {groups.map((g) => (
          <section
            key={g}
            id={`group-${g.replace(/\W+/g, "-").toLowerCase()}`}
            className="scroll-mt-24 space-y-2"
          >
            <h2 className="pt-2 text-[1.125rem] font-bold">{g}</h2>
            {shown
              .filter((t) => t.group === g)
              .map((t) => (
                <Topic
                  key={t.id}
                  topic={t}
                  open={t.id === hash || (q.length > 2 && shown.length <= 3)}
                />
              ))}
          </section>
        ))}
        <p className={cn("text-[0.8125rem] text-ink-2")}>
          Developers and technical staff: see{" "}
          <code>docs/maintenance-guide.md</code> in the project for adding
          features, fields, roles and releases.
        </p>
      </div>
    </>
  );
}
