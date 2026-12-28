"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Dialog } from "@/components/ui/overlay";
import { isLive } from "@/config/env";
import { navGroups } from "@/config/nav";
import { accessFor } from "@/config/roles";
import { useList } from "@/data";
import { usePreferences } from "@/data/preferences";
import { useScopedLeads } from "@/features/shared/lookups";

export function SearchPalette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { role } = usePreferences();
  const leads = useScopedLeads().data ?? [];
  const cases = useList("cases").data ?? [];
  const [term, setTerm] = useState("");
  const q = term.trim().toLowerCase();

  const pages = navGroups
    .flatMap((g) => g.items)
    .filter((i) => accessFor(role, i.module) !== "none")
    .map((i) => ({ href: i.href, title: i.label, meta: "Page" }));
  const records = [
    ...(accessFor(role, "leads") === "none"
      ? []
      : leads.map((l) =>
          l.clientId
            ? {
                href: `/clients/${l.clientId}`,
                title: l.fullName,
                meta: `Client, ${l.clientId}`,
              }
            : {
                href: `/leads/${l.id}`,
                title: l.fullName,
                meta: `Lead, ${l.id}`,
              },
        )),
    ...(accessFor(role, "applications") === "none"
      ? []
      : cases.map((c) => ({
          href: `/clients/${c.clientId}?case=${c.id}`,
          title: `${c.serviceType}: ${c.country}`,
          meta: `Visa case, ${c.id}`,
        }))),
  ];
  const results = q
    ? [...records, ...pages]
        .filter((r) => `${r.title} ${r.meta}`.toLowerCase().includes(q))
        .slice(0, 12)
    : pages.slice(0, 8);

  return (
    <Dialog open onClose={onClose} title="Search">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (results[0]) {
            router.push(results[0].href);
            onClose();
          }
        }}
      >
        <input
          type="search"
          autoFocus
          aria-label="Search"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Name, ID or page"
          className="control"
        />
      </form>
      <ul className="mt-3 divide-y divide-line">
        {results.map((r) => (
          <li key={r.href}>
            <Link
              href={r.href}
              onClick={onClose}
              className="flex min-h-11 items-center justify-between gap-3 px-2 hover:bg-pale"
            >
              <span className="truncate font-medium">{r.title}</span>
              <span className="shrink-0 text-[0.8125rem] text-ink-2">{r.meta}</span>
            </Link>
          </li>
        ))}
        {!results.length ? (
          <li className="py-4 text-center text-ink-2">
            {isLive ? "No matches." : "No matches in the demo data."}
          </li>
        ) : null}
      </ul>
    </Dialog>
  );
}
