"use client";
import type { ReactNode } from "react";
import { isLive } from "@/config/env";
import { channelLabels, destinations, leadStages } from "@/config/lists";
import { useFinanceSummary, useList } from "@/data";
import type { FinanceSummary } from "@/data/adapter";
import type { Channel, CrmRecords, Lead } from "@/data/types";
import { plain } from "@/features/finance/words";
import { dayKey, formatDate, formatMoney, relativeTime } from "@/lib/format";
import {
  Area,
  Bars,
  Donut,
  Funnel,
  Gauge,
  Heat,
  Kpis,
  Panel,
  type SeriesColor,
  Stacked,
  type StackRow,
  share,
  stackedTable,
} from "./viz";

export interface ReportData {
  leads: CrmRecords["leads"][];
  activities: CrmRecords["activities"][];
  appointments: CrmRecords["appointments"][];
  cases: CrmRecords["cases"][];
  invoices: CrmRecords["invoices"][];
  payments: CrmRecords["payments"][];
  conversations: CrmRecords["conversations"][];
  handoffs: CrmRecords["handoffs"][];
  tasks: CrmRecords["tasks"][];
  users: CrmRecords["users"][];
  summary: FinanceSummary;
}

export const ranges = [
  "All time",
  "Last 30 days",
  "Last 14 days",
  "Last 7 days",
];

/** Loads every report source and applies the date range and destination. */
export function useReportData(range: string, destination: string) {
  const queries = [
    useList("leads"),
    useList("activities"),
    useList("appointments"),
    useList("cases"),
    useList("invoices"),
    useList("payments"),
    useList("conversations"),
    useList("handoffs"),
    useList("tasks"),
    useList("users"),
  ] as const;
  const summary = useFinanceSummary(range);
  const all = [...queries, summary];
  const failed = all.find((q) => q.isError);
  const retry = () => all.forEach((q) => void q.refetch());
  if (failed) return { error: failed.error, retry };
  if (all.some((q) => q.isPending)) return { retry };

  const days = Number(range.match(/\d+/)?.[0] ?? 0);
  const from = days ? Date.now() - days * 86400000 : 0;
  const inRange = (iso: string) => new Date(iso).getTime() >= from;
  const [
    leads,
    activities,
    appointments,
    cases,
    invoices,
    payments,
    conversations,
    handoffs,
    tasks,
    users,
  ] = queries.map((q) => q.data) as [
    ReportData["leads"],
    ReportData["activities"],
    ReportData["appointments"],
    ReportData["cases"],
    ReportData["invoices"],
    ReportData["payments"],
    ReportData["conversations"],
    ReportData["handoffs"],
    ReportData["tasks"],
    ReportData["users"],
  ];
  const data: ReportData = {
    leads: leads.filter(
      (l) =>
        inRange(l.createdAt) && (!destination || l.destination === destination),
    ),
    activities,
    appointments: appointments.filter((a) => inRange(a.start)),
    cases: cases.filter(
      (c) =>
        inRange(c.createdAt) && (!destination || c.country === destination),
    ),
    invoices: invoices.filter((i) => inRange(i.dueAt)),
    payments: payments.filter((p) => inRange(p.at)),
    conversations: conversations.filter((c) => inRange(c.lastAt)),
    handoffs: handoffs.filter((h) => inRange(h.createdAt)),
    tasks,
    users,
    summary: summary.data as FinanceSummary,
  };
  return { data, retry };
}

const qualified = (l: Lead) =>
  ["qualified", "booked", "proposal", "won"].includes(l.stageId);
const count = <T,>(rows: T[], test: (r: T) => boolean) =>
  rows.filter(test).length;
/** Counts per label, largest first, unless an order is given. */
function group<T>(
  rows: T[],
  key: (r: T) => string | undefined,
  order?: string[],
) {
  const labels = order ?? [
    ...new Set(rows.map((r) => key(r) ?? "Not provided")),
  ];
  const data = labels.map((label) => ({
    label,
    value: count(rows, (r) => (key(r) ?? "Not provided") === label),
  }));
  return order ? data : data.sort((a, b) => b.value - a.value);
}
const barTable = (
  name: string,
  data: { label: string; value: number }[],
  base: number,
) => ({
  head: [name, "Records", "Share"],
  rows: data
    .filter(() => base > 0)
    .map((d) => [d.label, d.value, share(d.value, base)]),
});

function BarPanel({
  title,
  name,
  data,
  base,
  unit,
  note,
  className,
  as = "bars",
}: {
  title: string;
  name: string;
  data: { label: string; value: number }[];
  base: number;
  unit: string;
  note?: string;
  className?: string;
  as?: "bars" | "donut" | "pie" | "funnel";
}) {
  return (
    <Panel
      title={title}
      note={note}
      className={className}
      table={barTable(name, data, base)}
    >
      {as === "bars" ? (
        <Bars data={data} base={base} unit={unit} />
      ) : as === "funnel" ? (
        <Funnel data={data} unit={unit} />
      ) : (
        <Donut data={data} unit={unit} pie={as === "pie"} />
      )}
    </Panel>
  );
}

function StackPanel({
  title,
  name,
  rows,
  series,
  note,
  className,
}: {
  title: string;
  name: string;
  rows: StackRow[];
  series: [string, SeriesColor][];
  note?: string;
  className?: string;
}) {
  const used = rows.filter((r) => r.parts.some(Boolean));
  return (
    <Panel
      title={title}
      note={note}
      className={className}
      table={stackedTable(name, used, series)}
    >
      <Stacked rows={used} series={series} />
    </Panel>
  );
}

const figures = (
  items: [string, ReactNode, string?, ("danger" | "info")?][],
) => <Kpis items={items} />;
const grid = "grid grid-cols-1 gap-3 xl:grid-cols-2";
const wide = "xl:col-span-2";

function lastDays(n: number) {
  return Array.from({ length: n }, (_, i) => {
    const date = new Date(Date.now() - (n - 1 - i) * 86400000);
    return {
      key: dayKey(date),
      label: new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Dhaka",
        day: "numeric",
        month: "short",
      }).format(date),
    };
  });
}
const channels = Object.keys(channelLabels).filter(
  (c) => c !== "instagram",
) as Channel[];

function SourceChannel({ d }: { d: ReportData }) {
  const base = d.leads.length;
  const bySource = group(d.leads, (l) => channelLabels[l.source]);
  const daily = lastDays(14).map((day) => ({
    label: day.label,
    value: count(d.leads, (l) => dayKey(l.createdAt) === day.key),
  }));
  const series: [string, SeriesColor][] = [
    ["Qualified or later", "first"],
    ["Not yet qualified", "rest"],
  ];
  const rows = channels.map((c) => {
    const own = d.leads.filter((l) => l.source === c);
    return {
      label: channelLabels[c],
      parts: [count(own, qualified), count(own, (l) => !qualified(l))],
    };
  });
  return (
    <>
      {figures([
        ["Enquiries", base || undefined],
        ["Channels in use", base ? bySource.length : undefined],
        [
          "Top channel",
          bySource[0]?.label,
          bySource[0] ? `${bySource[0].value} of ${base}` : undefined,
        ],
        [
          "From the chatbot",
          base ? count(d.leads, (l) => !!l.fromChatbot) : undefined,
          base ? `of ${base}` : undefined,
        ],
      ])}
      <div className={grid}>
        <Panel
          title="Enquiries per day"
          note="Last 14 days, Asia/Dhaka"
          className={wide}
          table={{
            head: ["Day", "Enquiries"],
            rows: daily.map((x) => [x.label, x.value]),
          }}
        >
          <Area data={daily} unit="enquiries" />
        </Panel>
        <BarPanel
          as="donut"
          title="Enquiries by channel"
          name="Channel"
          data={bySource}
          base={base}
          unit="enquiries"
        />
        <StackPanel
          title="Quality by channel"
          name="Channel"
          rows={rows}
          series={series}
        />
        <BarPanel
          title="Preferred destination"
          name="Destination"
          data={group(d.leads, (l) => l.destination)}
          base={base}
          unit="enquiries"
        />
        <BarPanel
          as="pie"
          title="Enquiry type"
          name="Type"
          data={group(
            d.leads,
            (l) =>
              ({ study: "Study", work: "Work", general: "General" })[l.type],
          )}
          base={base}
          unit="enquiries"
        />
      </div>
    </>
  );
}

function ResponseTime({ d }: { d: ReportData }) {
  const replied = new Set(
    d.activities.filter((a) => a.kind === "reply").map((a) => a.leadId),
  );
  const waiting = d.leads
    .filter((l) => !replied.has(l.id))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const base = d.leads.length;
  const series: [string, SeriesColor][] = [
    ["Reply recorded", "first"],
    ["No reply recorded", "second"],
  ];
  const rows = channels.map((c) => {
    const own = d.leads.filter((l) => l.source === c);
    return {
      label: channelLabels[c],
      parts: [
        count(own, (l) => replied.has(l.id)),
        count(own, (l) => !replied.has(l.id)),
      ],
    };
  });
  return (
    <>
      {figures([
        ["Median first response", undefined, "Needs a server calculation"],
        ["90th percentile", undefined, "Needs a server calculation"],
        [
          "Reply recorded",
          base ? base - waiting.length : undefined,
          base ? `of ${base} enquiries` : undefined,
        ],
        [
          "No reply recorded",
          base ? waiting.length : undefined,
          base ? `of ${base} enquiries` : undefined,
          "danger",
        ],
      ])}
      <div className={grid}>
        <Panel title="Reply coverage">
          <Gauge
            label="Reply recorded"
            value={base - waiting.length}
            base={base}
            color={2}
          />
        </Panel>
        <StackPanel
          title="Reply coverage by channel"
          name="Channel"
          rows={rows}
          series={series}
        />
        <Panel
          title="Waiting longest for a reply"
          note="Oldest first"
          className={wide}
        >
          {waiting.length ? (
            <ul className="divide-y divide-line text-[0.875rem]">
              {waiting.slice(0, 6).map((l) => (
                <li
                  key={l.id}
                  className="flex flex-wrap justify-between gap-2 py-2"
                >
                  <a
                    href={`/leads/${l.id}`}
                    className="font-semibold text-navy hover:underline"
                  >
                    {l.fullName}
                  </a>
                  <span className="text-ink-2">
                    {channelLabels[l.source]}, received{" "}
                    {relativeTime(l.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-2">
              Every enquiry in this selection has a reply.
            </p>
          )}
        </Panel>
      </div>
    </>
  );
}

function LeadQuality({ d }: { d: ReportData }) {
  const base = d.leads.length;
  const good = count(d.leads, qualified);
  const series: [string, SeriesColor][] = [
    ["Qualified or later", "first"],
    ["Not yet qualified", "rest"],
  ];
  const split = (label: string, own: Lead[]) => ({
    label,
    parts: [count(own, qualified), count(own, (l) => !qualified(l))],
  });
  return (
    <>
      {figures([
        [
          "Qualified or later",
          base ? good : undefined,
          base ? `of ${base}, ${share(good, base)}` : undefined,
        ],
        ["Not yet qualified", base ? base - good : undefined],
        [
          "Nurture",
          base ? count(d.leads, (l) => l.stageId === "nurture") : undefined,
        ],
        [
          "Closed as lost",
          base ? count(d.leads, (l) => l.stageId === "lost") : undefined,
        ],
      ])}
      <div className={grid}>
        <Panel
          title="Share qualified"
          note={`Base: ${base} enquiries; counted by current stage`}
        >
          <Gauge label="Qualified or later" value={good} base={base} />
        </Panel>
        <StackPanel
          title="By destination"
          name="Destination"
          rows={destinations.map((x) =>
            split(
              x,
              d.leads.filter((l) => l.destination === x),
            ),
          )}
          series={series}
        />
        <StackPanel
          title="By enquiry type"
          name="Type"
          rows={(["study", "work", "general"] as const).map((t) =>
            split(
              { study: "Study", work: "Work", general: "General" }[t],
              d.leads.filter((l) => l.type === t),
            ),
          )}
          series={series}
        />
        <BarPanel
          as="donut"
          title="Consent record"
          name="Consent"
          data={group(d.leads, (l) => l.consent.status, [
            "Given",
            "Not recorded",
            "Withdrawn",
          ])}
          base={base}
          unit="leads"
        />
        <BarPanel
          className={wide}
          title="Reasons for closing as lost"
          name="Reason"
          data={group(
            d.leads.filter((l) => l.stageId === "lost"),
            (l) => l.lostReason,
          )}
          base={count(d.leads, (l) => l.stageId === "lost")}
          unit="leads"
        />
      </div>
    </>
  );
}

const outcomes = [
  "Requested",
  "Confirmed",
  "Rescheduled",
  "Attended",
  "No-show",
  "Cancelled",
];

function Appointments({ d }: { d: ReportData }) {
  const base = d.appointments.length;
  const n = (s: string) => count(d.appointments, (a) => a.status === s);
  const counsellors = d.users.filter((u) => u.role === "counsellor");
  return (
    <>
      {figures([
        ["Bookings", base || undefined],
        [
          "Attended",
          base ? n("Attended") : undefined,
          base ? `of ${base}` : undefined,
        ],
        [
          "No-shows",
          base ? n("No-show") : undefined,
          base ? `of ${base}` : undefined,
          "danger",
        ],
        ["Awaiting confirmation", base ? n("Requested") : undefined],
      ])}
      <div className={grid}>
        <BarPanel
          as="donut"
          title="Bookings by status"
          name="Status"
          data={group(d.appointments, (a) => a.status, outcomes)}
          base={base}
          unit="bookings"
        />
        <BarPanel
          as="pie"
          title="Meeting channel"
          name="Channel"
          data={group(d.appointments, (a) => a.channel)}
          base={base}
          unit="bookings"
        />
        <Panel title="Bookings by counsellor and status" className={wide}>
          <Heat
            corner="Counsellor"
            columns={outcomes}
            rows={counsellors.map((u) => ({
              label: u.name,
              values: outcomes.map((s) =>
                count(
                  d.appointments,
                  (a) => a.counsellorId === u.id && a.status === s,
                ),
              ),
            }))}
          />
        </Panel>
      </div>
    </>
  );
}

function StageConversion({ d }: { d: ReportData }) {
  const base = d.leads.length;
  const stages = group(
    d.leads,
    (l) => leadStages.find((s) => s.id === l.stageId)?.label,
    leadStages.map((s) => s.label),
  );
  const series: [string, SeriesColor][] = [
    ["Study", "first"],
    ["Work", "second"],
    ["General", "rest"],
  ];
  const rows = leadStages.map((s) => ({
    label: s.label,
    parts: (["study", "work", "general"] as const).map((t) =>
      count(d.leads, (l) => l.stageId === s.id && l.type === t),
    ),
  }));
  const open = count(
    d.leads,
    (l) => !["won", "lost", "nurture"].includes(l.stageId),
  );
  return (
    <>
      {figures([
        ["Leads", base || undefined],
        ["Open pipeline", base ? open : undefined],
        [
          "Won",
          base ? count(d.leads, (l) => l.stageId === "won") : undefined,
          base ? `of ${base}` : undefined,
        ],
        [
          "Closed as lost",
          base ? count(d.leads, (l) => l.stageId === "lost") : undefined,
          base ? `of ${base}` : undefined,
        ],
      ])}
      <div className={grid}>
        <BarPanel
          as="funnel"
          title="Leads in each stage"
          note="Current stage, in pipeline order"
          name="Stage"
          data={stages}
          base={base}
          unit="leads"
        />
        <StackPanel
          title="Stages by enquiry type"
          name="Stage"
          rows={rows}
          series={series}
        />
      </div>
    </>
  );
}

function Services({ d }: { d: ReportData }) {
  const base = d.cases.length;
  return (
    <>
      {figures([
        ["Service cases", base || undefined],
        [
          "Clients with a case",
          base ? new Set(d.cases.map((c) => c.clientId)).size : undefined,
        ],
        [
          "Active cases",
          base ? count(d.cases, (c) => c.status === "Active") : undefined,
        ],
        [
          "Completed",
          base ? count(d.cases, (c) => c.status === "Completed") : undefined,
          base ? `of ${base}` : undefined,
        ],
      ])}
      <div className={grid}>
        <BarPanel
          as="donut"
          title="Cases by service"
          name="Service"
          data={group(d.cases, (c) => c.serviceType)}
          base={base}
          unit="cases"
        />
        <BarPanel
          title="Cases by country"
          name="Country"
          data={group(d.cases, (c) => c.country)}
          base={base}
          unit="cases"
        />
        <BarPanel
          title="Cases by application stage"
          name="Stage"
          data={group(d.cases, (c) => c.stage)}
          base={base}
          unit="cases"
        />
        <BarPanel
          as="pie"
          title="Cases by case status"
          name="Status"
          data={group(d.cases, (c) => c.status)}
          base={base}
          unit="cases"
        />
      </div>
    </>
  );
}

/** Amounts are shown as recorded; the UI adds nothing up. */
function Revenue({ d }: { d: ReportData }) {
  const base = d.invoices.length;
  const states = [
    "Draft",
    "Issued",
    "Partly paid",
    "Overdue",
    "Completed",
    "Voided",
  ];
  const max = Math.max(1, ...d.invoices.map((i) => i.total.amount));
  const s = d.summary;
  const money = (v: FinanceSummary["received"]) =>
    v ? formatMoney(v) : undefined;
  const hint = s.received
    ? isLive
      ? "From CRM records"
      : "From sample records"
    : "No figures to show";
  return (
    <>
      {figures([
        ["Money received", money(s.received), hint],
        ["Still to be paid", money(s.outstanding), hint],
        ["Money returned", money(s.refunds), hint],
        [
          "Late bills",
          base ? count(d.invoices, (i) => i.status === "Overdue") : undefined,
          base ? `of ${base}` : undefined,
          "danger",
        ],
      ])}
      <div className={grid}>
        <BarPanel
          as="donut"
          title="Bills by status"
          name="Status"
          data={group(
            d.invoices,
            (i) => plain("bill", i.status),
            states.map((x) => plain("bill", x)),
          )}
          base={base}
          unit="bills"
        />
        <Panel
          title="Asked and paid, bill by bill"
          note={`Latest 8, ${isLive ? "CRM" : "sample"} records. All are in the data table.`}
          table={{
            head: ["Bill", "Status", "Amount", "Paid"],
            rows: d.invoices.map((i) => [
              i.number,
              plain("bill", i.status),
              formatMoney(i.total),
              formatMoney({ amount: i.paid, currency: i.total.currency }),
            ]),
          }}
        >
          <div className="mb-3 flex gap-4 text-[0.875rem] text-ink-2">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-[2px] bg-chart-1" />
              Paid
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-[2px] bg-chart-rest" />
              Not yet paid
            </span>
          </div>
          <ul className="space-y-1.5 text-[0.875rem]">
            {d.invoices.slice(-8).map((i) => (
              <li
                key={i.id}
                title={`${i.number}: ${formatMoney({ amount: i.paid, currency: i.total.currency })} paid of ${formatMoney(i.total)} asked (${plain("bill", i.status)})`}
                className="grid grid-cols-[108px_1fr_auto] items-center gap-3"
              >
                <span className="truncate">{i.number}</span>
                <span className="relative h-3 border-l border-line-3">
                  <span
                    className="absolute inset-y-0 left-0 rounded-r-[4px] bg-chart-rest"
                    style={{ width: `${(i.total.amount / max) * 100}%` }}
                  />
                  <span
                    className="absolute inset-y-0 left-0 rounded-r-[4px] bg-chart-1"
                    style={{ width: `${(i.paid / max) * 100}%` }}
                  />
                </span>
                <span className="text-right tabular-nums">
                  {formatMoney(i.total)}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}

function CashMovement({ d }: { d: ReportData }) {
  const base = d.payments.length;
  const matched = d.payments
    .filter((p) => p.reconciled)
    .sort((a, b) => a.at.localeCompare(b.at));
  const max = Math.max(1, ...matched.map((p) => p.amount.amount));
  const movement = d.summary.movement;
  const rows = movement.map((m) => [
    m.label,
    m.received.toLocaleString("en-US"),
    m.expenses.toLocaleString("en-US"),
  ]);
  const top = Math.max(1, ...movement.flatMap((m) => [m.received, m.expenses]));
  return (
    <>
      {figures([
        [
          "Money left over",
          d.summary.net ? formatMoney(d.summary.net) : undefined,
          d.summary.net
            ? isLive
              ? "From CRM records"
              : "From sample records"
            : "No figures to show",
        ],
        ["Payments listed", base || undefined],
        [
          "Checked with bank",
          base ? matched.length : undefined,
          base ? `of ${base}` : undefined,
        ],
        [
          "Not yet checked",
          base ? base - matched.length : undefined,
          base ? `of ${base}` : undefined,
          "danger",
        ],
      ])}
      <div className={grid}>
        <Panel title="How much has been checked">
          <Gauge
            label="Checked with bank"
            value={matched.length}
            base={base}
            color={2}
          />
        </Panel>
        <Panel
          title="Payments checked with bank"
          note={`Latest 8${isLive ? "" : ", sample amounts"}. All are in the data table.`}
          table={{
            head: ["Reference", "Type", "Date", "Amount"],
            rows: matched.map((p) => [
              p.reference,
              plain("kind", p.kind),
              formatDate(p.at),
              formatMoney(p.amount),
            ]),
          }}
        >
          <ul className="space-y-1.5 text-[0.875rem]">
            {matched.slice(-8).map((p) => (
              <li
                key={p.id}
                title={`${plain("kind", p.kind)} ${p.reference}, ${formatDate(p.at)}: ${formatMoney(p.amount)}`}
                className="grid grid-cols-[minmax(100px,34%)_1fr_auto] items-center gap-3"
              >
                <span className="truncate">
                  {plain("kind", p.kind)}, {formatDate(p.at)}
                </span>
                <span className="relative h-3 border-l border-line-3">
                  <span
                    className={`absolute inset-y-0 left-0 rounded-r-[4px] ${p.kind === "Payment" ? "bg-chart-1" : "bg-chart-2"}`}
                    style={{ width: `${(p.amount.amount / max) * 100}%` }}
                  />
                </span>
                <span className="text-right tabular-nums">
                  {formatMoney(p.amount)}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel
          title="Money received and office spending over time"
          note={
            movement.length
              ? isLive
                ? "Figures in BDT"
                : "Sample figures in BDT"
              : isLive
                ? "No figures to show"
                : "No figures to show"
          }
          className={wide}
          table={
            movement.length
              ? { head: ["Period", "Received", "Spending"], rows }
              : undefined
          }
        >
          {movement.length ? (
            <div>
              <div className="mb-3 flex gap-4 text-[0.875rem] text-ink-2">
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-[2px] bg-chart-1" />
                  Received
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-[2px] bg-chart-2" />
                  Spending
                </span>
              </div>
              <div className="flex h-44 items-end gap-4 border-b border-line-3">
                {movement.map((m) => (
                  <div
                    key={m.label}
                    className="flex h-full flex-1 items-end justify-center gap-0.5"
                  >
                    {(
                      [
                        ["Received", m.received, "bg-chart-1"],
                        ["Spending", m.expenses, "bg-chart-2"],
                      ] as const
                    ).map(([name, value, color]) => (
                      <div
                        key={name}
                        title={`${m.label}, ${name.toLowerCase()}: BDT ${value.toLocaleString("en-US")}`}
                        className="flex h-full w-full max-w-8 flex-col justify-end"
                      >
                        <span
                          className={`grow-y block rounded-t-[8px] ${color}`}
                          style={{ height: `${(value / top) * 100}%` }}
                        />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
              <div className="mt-1 flex gap-4 text-[0.8125rem] text-ink-2">
                {movement.map((m) => (
                  <span key={m.label} className="flex-1 text-center">
                    {m.label}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-ink-2">— No figures supplied.</p>
          )}
        </Panel>
      </div>
    </>
  );
}

function Workload({ d }: { d: ReportData }) {
  const counsellors = d.users.filter((u) => u.role === "counsellor");
  const today = dayKey(new Date());
  const open = d.tasks.filter((t) => t.state !== "Done");
  const late = open.filter((t) => dayKey(t.dueAt) < today);
  const series: [string, SeriesColor][] = [
    ["Overdue", "second"],
    ["Due today or later", "first"],
  ];
  const rows = [
    ...counsellors.map((u) => [u.id, u.name] as const),
    [undefined, "Unassigned"] as const,
  ].map(([id, label]) => {
    const own = open.filter((t) => t.ownerId === id);
    const overdue = count(own, (t) => dayKey(t.dueAt) < today);
    return { label, parts: [overdue, own.length - overdue] };
  });
  return (
    <>
      {figures([
        ["Open tasks", open.length || undefined],
        [
          "Overdue",
          open.length ? late.length : undefined,
          open.length ? `of ${open.length}` : undefined,
          "danger",
        ],
        [
          "Waiting for client",
          open.length
            ? count(open, (t) => t.state === "Waiting for client")
            : undefined,
        ],
        ["Counsellors", counsellors.length || undefined],
      ])}
      <div className={grid}>
        <StackPanel
          title="Open tasks by counsellor"
          note="Current position; the date range does not apply"
          name="Counsellor"
          rows={rows}
          series={series}
        />
        <Panel title="Workload at a glance" note="Deeper tint means more">
          <Heat
            corner="Counsellor"
            columns={[
              "Active leads",
              "Open tasks",
              "Overdue",
              "Bookings",
              "Cases",
            ]}
            rows={counsellors.map((u) => ({
              label: u.name,
              values: [
                count(
                  d.leads,
                  (l) =>
                    l.ownerId === u.id &&
                    !["lost", "nurture", "won"].includes(l.stageId),
                ),
                count(open, (t) => t.ownerId === u.id),
                count(late, (t) => t.ownerId === u.id),
                count(d.appointments, (a) => a.counsellorId === u.id),
                count(d.cases, (c) => c.ownerId === u.id),
              ],
            }))}
          />
        </Panel>
      </div>
    </>
  );
}

function Chatbot({ d }: { d: ReportData }) {
  const base = d.conversations.length;
  const handed = new Set(d.handoffs.map((h) => h.conversationId));
  const withHandoff = count(d.conversations, (c) => handed.has(c.id));
  const series: [string, SeriesColor][] = [
    ["AI active", "first"],
    ["Taken over by staff", "second"],
  ];
  const rows = (
    ["web_chat", "whatsapp", "messenger", "instagram"] as const
  ).map((c) => {
    const own = d.conversations.filter((x) => x.channel === c);
    return {
      label: channelLabels[c],
      parts: [
        count(own, (x) => x.aiState === "active"),
        count(own, (x) => x.aiState === "paused"),
      ],
    };
  });
  return (
    <>
      {figures([
        ["Conversations", base || undefined],
        [
          "Handed to staff",
          base ? withHandoff : undefined,
          base ? `of ${base}, ${share(withHandoff, base)}` : undefined,
        ],
        [
          "Needing a reply",
          base ? count(d.conversations, (c) => c.needsReply) : undefined,
        ],
        ["Unanswered by the AI", undefined, "Not reported yet"],
      ])}
      <div className={grid}>
        <StackPanel
          title="Conversations by channel"
          name="Channel"
          rows={rows}
          series={series}
        />
        <Panel title="Handed to staff" note={`Base: ${base} conversations`}>
          <Gauge
            label="Handed to staff"
            value={withHandoff}
            base={base}
            color={3}
          />
        </Panel>
        <BarPanel
          as="donut"
          title="Why people were handed over"
          name="Reason"
          data={group(d.handoffs, (h) => h.reason)}
          base={d.handoffs.length}
          unit="handoffs"
        />
        <BarPanel
          as="funnel"
          title="Handoff progress"
          name="Status"
          data={group(d.handoffs, (h) => h.status, [
            "New",
            "Claimed",
            "Contacted",
            "Resolved",
          ])}
          base={d.handoffs.length}
          unit="handoffs"
        />
      </div>
    </>
  );
}

export const reportBodies: Record<
  string,
  (props: { d: ReportData }) => ReactNode
> = {
  "source-channel": SourceChannel,
  "response-time": ResponseTime,
  "lead-quality": LeadQuality,
  appointments: Appointments,
  "stage-conversion": StageConversion,
  services: Services,
  revenue: Revenue,
  "cash-movement": CashMovement,
  workload: Workload,
  chatbot: Chatbot,
};
