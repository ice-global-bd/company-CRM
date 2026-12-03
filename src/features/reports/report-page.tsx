"use client";
import { Download } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  DetailList,
  FilterSelect,
  Notice,
  PageHeader,
} from "@/components/ui/card";
import { ColumnChart } from "@/components/ui/charts";
import {
  DataState,
  NotFoundState,
  PermissionDenied,
} from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { channelLabels, destinations, leadStages } from "@/config/lists";
import { useList } from "@/data";
import { usePreferences } from "@/data/preferences";
import { useStaff } from "@/features/shared/lookups";
import { dayKey } from "@/lib/format";
import { reports } from "./definitions";
import { useVisibleReports } from "./reports";

export function ReportPage({ slug }: { slug: string }) {
  const report = reports.find((r) => r.slug === slug);
  const visible = useVisibleReports();
  const { role } = usePreferences();
  const { users } = useStaff();
  const leads = useList("leads");
  const tasks = useList("tasks");
  const appointments = useList("appointments");
  const cases = useList("cases");
  const invoices = useList("invoices");
  const payments = useList("payments");
  const conversations = useList("conversations");
  const [range, setRange] = useState("All time");
  const [destination, setDestination] = useState("");
  if (!report) return <NotFoundState what="Report" />;
  if (!visible.some((r) => r.slug === slug)) return <PermissionDenied />;
  const canExport = ["owner", "ops", "finance"].includes(role);
  const usesLeads = report.area === "leads";

  return (
    <>
      <nav aria-label="Breadcrumb" className="text-[13px]">
        <Link href="/reports" className="font-semibold text-navy underline">
          Reports
        </Link>{" "}
        / {report.title}
      </nav>
      <PageHeader
        eyebrow="Report"
        title={report.title}
        subtitle={report.text}
        actions={
          <>
            <FilterSelect
              label="Date range"
              value={range}
              options={["Last 7 days", "Last 30 days"]}
              onChange={(v) => setRange(v || "All time")}
            />
            {usesLeads ? (
              <FilterSelect
                label="Destination"
                value={destination}
                options={destinations}
                onChange={setDestination}
              />
            ) : null}
            <Button
              icon={Download}
              disabled={!canExport}
              aria-describedby={canExport ? undefined : "export-note"}
              onClick={() => toast("Export is not available in the demo")}
            >
              Export
            </Button>
          </>
        }
      />
      {canExport ? null : (
        <p id="export-note" className="text-[13px] text-ink-2">
          Export is disabled: your role does not have export permission.
        </p>
      )}
      <DataState
        queries={[
          leads,
          tasks,
          appointments,
          cases,
          invoices,
          payments,
          conversations,
        ]}
      >
        {(leadRows, taskRows, appts, caseRows, inv, pay, convs) => {
          const from =
            range === "All time"
              ? 0
              : Date.now() - (range === "Last 7 days" ? 7 : 30) * 86400000;
          const inRange = (iso: string) => new Date(iso).getTime() >= from;
          const scoped = leadRows.filter(
            (l) =>
              inRange(l.createdAt) &&
              (!destination || l.destination === destination),
          );
          const group = <T,>(
            rows: T[],
            key: (r: T) => string,
            labels?: string[],
          ) =>
            (labels ?? [...new Set(rows.map(key))]).map((label) => ({
              label,
              count: rows.filter((r) => key(r) === label).length,
            }));
          let data: { label: string; count: number }[] = [];
          let base = 0;
          const use = <T,>(
            rows: T[],
            key: (r: T) => string,
            labels?: string[],
          ) => {
            base = rows.length;
            data = base ? group(rows, key, labels) : [];
          };
          if (slug === "source-channel")
            use(scoped, (l) => channelLabels[l.source]);
          if (slug === "lead-quality")
            use(scoped, (l) =>
              ["qualified", "booked", "proposal", "won"].includes(l.stageId)
                ? "Qualified or later"
                : "Not yet qualified",
            );
          if (slug === "stage-conversion")
            use(
              scoped,
              (l) =>
                leadStages.find((s) => s.id === l.stageId)?.label ?? l.stageId,
              leadStages.map((s) => s.label),
            );
          if (slug === "appointments")
            use(
              appts.filter((a) => inRange(a.start)),
              (a) => a.status,
            );
          if (slug === "services")
            use(
              caseRows.filter((c) => inRange(c.createdAt)),
              (c) => c.serviceType,
            );
          if (slug === "revenue")
            use(
              inv.filter((i) => inRange(i.dueAt)),
              (i) => i.status,
            );
          if (slug === "cash-movement")
            use(
              pay.filter((p) => p.reconciled && inRange(p.at)),
              (p) => p.kind,
            );
          if (slug === "workload")
            use(
              taskRows.filter((t) => t.state !== "Done" && inRange(t.dueAt)),
              (t) =>
                users.find((u) => u.id === t.ownerId)?.name ?? "Unassigned",
            );
          if (slug === "chatbot")
            use(
              convs.filter((c) => inRange(c.lastAt)),
              (c) => channelLabels[c.channel],
            );
          const unavailable = slug === "response-time";
          return (
            <>
              {unavailable ? (
                <Notice tone="warning">
                  Response times need a server-side calculation over real
                  message history. No figure is shown rather than an invented
                  one.
                </Notice>
              ) : null}
              <Card
                title={`${report.title}: record count`}
                footer={`Period: ${range} (to ${dayKey(new Date())}, Asia/Dhaka) · Base: ${base} demo records · Method: simple count of records in each group.`}
              >
                <ColumnChart
                  label={`${report.title} by group`}
                  data={data}
                  series={[{ key: "count", label: "Records", color: "navy" }]}
                />
              </Card>
              <Card title="Data">
                {data.length ? (
                  <table className="w-full text-[14px]">
                    <thead>
                      <tr className="bg-page text-left">
                        <th className="p-2">Group</th>
                        <th className="p-2 text-right">Records</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.map((d) => (
                        <tr key={d.label} className="border-t border-line">
                          <td className="p-2">{d.label}</td>
                          <td className="p-2 text-right tabular-nums">
                            {d.count}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="text-ink-2">— No data for this selection.</p>
                )}
              </Card>
              <Card title="Definitions">
                <DetailList columns={1} items={report.definitions} />
              </Card>
            </>
          );
        }}
      </DataState>
    </>
  );
}
