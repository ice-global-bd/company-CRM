"use client";
import { BarChart3 } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { usePreferences } from "@/data/preferences";
import { useAccess } from "@/features/shared/lookups";
import { limitedAreas, reports } from "./definitions";

export function useVisibleReports() {
  const { role } = usePreferences();
  const access = useAccess("reports");
  return reports.filter(
    (r) => access === "full" || limitedAreas[role]?.includes(r.area),
  );
}

export function ReportIndex() {
  const visible = useVisibleReports();
  return (
    <>
      <PageHeader
        eyebrow="Insight"
        title="Reports"
        subtitle="Every rate states its period, base count and method."
      />
      {visible.length ? (
        <ul className="grid gap-4 xs:grid-cols-2 xl:grid-cols-3">
          {visible.map((r) => (
            <li key={r.slug}>
              <Link
                href={`/reports/${r.slug}`}
                className="flex h-full gap-3 rounded-card bg-surface p-4 shadow-card hover:shadow-raised"
              >
                <BarChart3 className="size-6 shrink-0 text-navy" aria-hidden />
                <span>
                  <span className="block text-lg font-bold">{r.title}</span>
                  <span className="text-[13px] text-ink-2">{r.text}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No reports for this role" />
      )}
    </>
  );
}
