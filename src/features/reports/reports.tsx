"use client";
import { Download } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DetailList, FilterSelect, PageHeader } from "@/components/ui/card";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { isLive } from "@/config/env";
import { destinations } from "@/config/lists";
import { usePreferences } from "@/data/preferences";
import { useAccess } from "@/features/shared/lookups";
import { dayKey } from "@/lib/format";
import { limitedAreas, type ReportInfo, reports } from "./definitions";
import { ranges, reportBodies, useReportData } from "./sections";

export function useVisibleReports() {
  const { role } = usePreferences();
  const access = useAccess("reports");
  return reports.filter(
    (r) => access === "full" || limitedAreas[role]?.includes(r.area),
  );
}

/** The given reports, one section after another, sharing one set of filters. */
export function ReportView({
  list,
  single,
}: {
  list: ReportInfo[];
  single?: boolean;
}) {
  const { role } = usePreferences();
  const [range, setRange] = useState("All time");
  const [destination, setDestination] = useState("");
  const { data, error, retry } = useReportData(range, destination);
  const canExport = ["owner", "ops", "finance"].includes(role);
  const only = single ? list[0] : undefined;

  return (
    <>
      <PageHeader
        title={only?.title ?? "Reports"}
        subtitle={
          only?.text ??
          "Every report on one page. Rates state their period, base count and method."
        }
        actions={
          <>
            <FilterSelect
              label="Date range"
              value={range === "All time" ? "" : range}
              options={ranges.slice(1)}
              onChange={(v) => setRange(v || "All time")}
            />
            <FilterSelect
              label="Destination"
              value={destination}
              options={destinations}
              onChange={setDestination}
            />
            <Button
              icon={Download}
              disabled={!canExport}
              aria-describedby={canExport ? undefined : "export-note"}
              onClick={() =>
                toast(
                  isLive
                    ? "Export is not built yet"
                    : "Export is not available in the demo",
                )
              }
            >
              Export
            </Button>
          </>
        }
      />
      {canExport ? null : (
        <p id="export-note" className="text-[0.8125rem] text-ink-2">
          Export is disabled: your role does not have export permission.
        </p>
      )}
      {single ? null : (
        <nav
          aria-label="Report sections"
          className="app-chrome no-scrollbar !sticky top-[calc(56px+env(safe-area-inset-top))] z-20 -mx-3.5 flex gap-1 overflow-x-auto border-b border-line-2 bg-page px-3.5 py-2 md:-mx-5 md:px-5 lg:top-[72px] xl:-mx-8 xl:px-8"
        >
          {list.map((r) => (
            <a
              key={r.slug}
              href={`#${r.slug}`}
              className="flex min-h-9 shrink-0 items-center rounded-control bg-surface px-3 text-[0.8125rem] font-medium shadow-card hover:bg-pale pointer-coarse:min-h-11"
            >
              {r.title}
            </a>
          ))}
        </nav>
      )}
      {error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : !data ? (
        <Skeleton rows={8} />
      ) : (
        <div className="space-y-10">
          {list.map((r) => {
            const Body = reportBodies[r.slug];
            if (!Body) return null;
            return (
              <section
                key={r.slug}
                id={r.slug}
                aria-label={r.title}
                className="scroll-mt-36 space-y-3"
              >
                {single ? null : (
                  <header className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-semibold tracking-[-0.01em]">
                        {r.title}
                      </h2>
                      <p className="text-[0.8125rem] text-ink-2">{r.text}</p>
                    </div>
                    <Link
                      href={`/reports/${r.slug}`}
                      className="text-[0.8125rem] font-semibold text-navy underline"
                    >
                      Open on its own
                    </Link>
                  </header>
                )}
                <Body d={data} />
                <details
                  className="rounded-card bg-surface p-4 text-[0.8125rem] shadow-card"
                  open={single}
                >
                  <summary className="cursor-pointer font-semibold">
                    Definitions and method
                  </summary>
                  <div className="mt-3 space-y-3">
                    <DetailList columns={1} items={r.definitions} />
                    <p className="text-ink-2">
                      Period: {range.toLowerCase()} (to {dayKey(new Date())},
                      Asia/Dhaka)
                      {destination ? `, destination ${destination}` : ""}.
                      Method: simple counts of {isLive ? "CRM" : "demo"}{" "}
                      records; percentages are a group’s share of the stated
                      base.
                    </p>
                  </div>
                </details>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}

export function ReportIndex() {
  const visible = useVisibleReports();
  return visible.length ? (
    <ReportView list={visible} />
  ) : (
    <EmptyState title="No reports for this role" />
  );
}
