"use client";
import { Download } from "lucide-react";
import { useState } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { Button, LinkButton } from "@/components/ui/button";
import { FilterSelect, PageHeader } from "@/components/ui/card";
import { ColumnChart } from "@/components/ui/charts";
import { type Column, DataTable } from "@/components/ui/data-table";
import { DataState } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { isLive } from "@/config/env";
import { useFinanceSummary, useList } from "@/data";
import type { Money } from "@/data/types";
import { Donut, Gauge, Kpis, Panel } from "@/features/reports/viz";
import { leadName, useAccess } from "@/features/shared/lookups";
import { formatDate, formatMoney } from "@/lib/format";
import { SourceNote } from "./shared";
import { plain } from "./words";

/** Received, then each amount taken away, ending at what is left. */
function Waterfall({ steps }: { steps: [string, Money | null, number][] }) {
  const [first, ...rest] = steps;
  const top = Math.max(1, first?.[1]?.amount ?? 0);
  let level = first?.[1]?.amount ?? 0;
  const bars = steps.map(([label, money, color], i) => {
    const value = money?.amount ?? 0;
    const taken = i > 0 && i < rest.length;
    if (taken) level -= value;
    return { label, money, color, start: taken ? Math.max(level, 0) : 0, value };
  });
  return (
    <ul className="space-y-3 text-[0.875rem]">
      {bars.map((b, i) => (
        <li key={b.label}>
          <p className="flex justify-between gap-2">
            <span>{b.label}</span>
            <strong className="tabular-nums">
              {b.money ? formatMoney(b.money) : "—"}
            </strong>
          </p>
          <span className="relative mt-1 block h-4 rounded-full bg-neutral-bg">
            <span
              className="grow-x absolute inset-y-0 rounded-full"
              style={{
                left: `${(b.start / top) * 100}%`,
                width: `${(Math.min(Math.max(b.value, 0), top) / top) * 100}%`,
                background: `var(--cat-${b.color})`,
                animationDelay: `${i * 150}ms`,
              }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}

interface Row {
  id: string;
  at: string;
  reference: string;
  type: string;
  client: string;
  category: string;
  amount: Money;
  status: string;
}

export function CashFlow() {
  const [range, setRange] = useState("This month");
  const summary = useFinanceSummary(range);
  const payments = useList("payments");
  const invoices = useList("invoices");
  const expenses = useList("expenses");
  const leads = useList("leads");
  const full = useAccess("finance") === "full";
  const columns: Column<Row>[] = [
    {
      id: "date",
      header: "Date",
      value: (r) => r.at,
      cell: (r) => formatDate(r.at),
    },
    { id: "reference", header: "Reference no.", value: (r) => r.reference },
    { id: "type", header: "Type", value: (r) => r.type, filter: true },
    { id: "client", header: "From / paid to", value: (r) => r.client },
    {
      id: "category",
      header: "Category",
      value: (r) => r.category,
      filter: true,
    },
    {
      id: "amount",
      header: "Amount",
      value: (r) => r.amount.amount,
      cell: (r) => formatMoney(r.amount),
      align: "right",
    },
    {
      id: "currency",
      header: "Currency",
      value: (r) => r.amount.currency,
      hidden: true,
    },
    {
      id: "status",
      header: "Status",
      value: (r) => r.status,
      cell: (r) => <StatusBadge status={r.status} />,
      filter: true,
    },
  ];
  return (
    <>
      <PageHeader
        title="Money overview"
        subtitle="What came in, what went out, and what is still to be paid."
        actions={
          <>
            <FilterSelect
              label="Date range"
              value={range}
              options={["This month", "Last month", "This year"]}
              onChange={(v) => setRange(v || "This month")}
            />
            <Button
              icon={Download}
              disabled={!full}
              title={full ? undefined : "Your role cannot export"}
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
            <LinkButton href="/finance/reconciliation">Bank check</LinkButton>
            <LinkButton href="/finance/accounts">Money by client</LinkButton>
          </>
        }
      />
      <SourceNote />
      <DataState queries={[summary, payments, invoices, expenses, leads]}>
        {(s, pay, inv, exp, people) => {
          const rows: Row[] = [
            ...pay.map((p) => {
              const i = inv.find((x) => x.id === p.invoiceId);
              return {
                id: p.id,
                at: p.at,
                reference: p.reference,
                type: plain("kind", p.kind),
                client: leadName(people, i?.leadId),
                category: "Client payments",
                amount: p.amount,
                status: plain("payment", p.status),
              };
            }),
            ...exp.map((e) => ({
              id: e.id,
              at: e.at,
              reference: e.id,
              type: "Office spending",
              client: e.vendor,
              category: e.category,
              amount: e.amount,
              status: plain("spending", e.status),
            })),
          ].sort((a, b) => b.at.localeCompare(a.at));
          const money = (v: Money | null) => (v ? formatMoney(v) : undefined);
          const tally = (keys: string[]) =>
            [...new Set(keys)]
              .map((label) => ({
                label,
                value: keys.filter((k) => k === label).length,
              }))
              .sort((x, y) => y.value - x.value);
          const bills = inv.filter(
            (i) => !["Draft", "Voided"].includes(i.status),
          );
          return (
            <>
              <Kpis
                className="2xl:grid-cols-5 md:grid-cols-3 [&>*:first-child]:col-span-2 2xl:[&>*:first-child]:col-span-1"
                items={[
                  ["Money received", money(s.received), "Clients paid us", undefined, "/finance/payments"],
                  ["Still to be paid", money(s.outstanding), "Billed but not paid yet", undefined, "/finance/invoices"],
                  ["Office spending", money(s.expenses), "Approved costs we paid", undefined, "/finance/expenses"],
                  ["Money returned", money(s.refunds), "Given back to clients", undefined, "/finance/payments"],
                  ["Money left over", money(s.net), "Received, minus returned and spending", undefined, "/reports/cash-movement"],
                ]}
              />
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-[3fr_2fr]">
                <Panel title={`Money in and money out (${range.toLowerCase()})`}>
                  <ColumnChart
                    label="Money received and office spending over time"
                    data={s.movement}
                    series={[
                      { key: "received", label: "Received", color: "navy" },
                      { key: "expenses", label: "Spending", color: "gold" },
                    ]}
                  />
                </Panel>
                <Panel title="Where the money went" note={range}>
                  <Waterfall
                    steps={[
                      ["Money received", s.received, 1],
                      ["Returned to clients", s.refunds, 4],
                      ["Office spending", s.expenses, 2],
                      ["Money left over", s.net, 3],
                    ]}
                  />
                </Panel>
              </div>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Panel title="Bills fully paid" note="All bills sent, all time">
                  <Gauge
                    label="Fully paid"
                    value={bills.filter((i) => i.status === "Completed").length}
                    base={bills.length}
                    color={2}
                  />
                </Panel>
                <Panel title="Bills by status" note="Number of bills, all time">
                  <Donut
                    data={tally(inv.map((i) => plain("bill", i.status)))}
                    unit="bills"
                  />
                </Panel>
                <Panel title="What we spend on" note="Number of costs, all time">
                  <Donut
                    data={tally(exp.map((e) => e.category))}
                    unit="costs"
                    pie
                  />
                </Panel>
                <Panel title="Expected, not yet received">
                  <p className="text-[2rem] font-bold text-navy">
                    {money(s.forecast) ?? "—"}
                  </p>
                  <p className="text-[0.875rem] text-ink-2">
                    A guess based on enquiries still in progress. We do not have
                    this money, so it is not counted in the totals.
                  </p>
                </Panel>
              </div>
              <h2 className="text-[1.375rem] font-bold">All money activity</h2>
              <DataTable label="entries" rows={rows} columns={columns} />
            </>
          );
        }}
      </DataState>
    </>
  );
}
