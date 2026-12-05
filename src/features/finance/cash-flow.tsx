"use client";
import { Download } from "lucide-react";
import { useState } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, FilterSelect, PageHeader, StatCard } from "@/components/ui/card";
import { ColumnChart } from "@/components/ui/charts";
import { type Column, DataTable } from "@/components/ui/data-table";
import { DataState } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { isLive } from "@/config/env";
import { useFinanceSummary, useList } from "@/data";
import type { Money } from "@/data/types";
import {
  PermissionSummary,
  TransactionsTable,
} from "@/features/overview/owner-panels";
import { leadName, useAccess } from "@/features/shared/lookups";
import { formatDate, formatMoney } from "@/lib/format";
import { SourceNote } from "./shared";
import { plain } from "./words";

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
          const card = (
            label: string,
            meaning: string,
            value: Money | null,
            href: string,
          ) => (
            <StatCard
              label={label}
              href={href}
              value={value && formatMoney(value)}
              hint={meaning}
            />
          );
          return (
            <>
              <div className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-[var(--card-edge)] bg-surface 2xl:grid-cols-5">
                {card(
                  "Money received",
                  "Clients paid us",
                  s.received,
                  "/finance/payments",
                )}
                {card(
                  "Still to be paid",
                  "Billed but not paid yet",
                  s.outstanding,
                  "/finance/invoices",
                )}
                {card(
                  "Office spending",
                  "Approved costs we paid",
                  s.expenses,
                  "/finance/expenses",
                )}
                {card(
                  "Money returned",
                  "Given back to clients",
                  s.refunds,
                  "/finance/payments",
                )}
                {card(
                  "Money left over",
                  "Received, minus returned and spending",
                  s.net,
                  "/reports/cash-movement",
                )}
              </div>
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-[2fr_1fr]">
                <Card title={`Money in and money out (${range.toLowerCase()})`}>
                  <ColumnChart
                    label="Money received and office spending over time"
                    data={s.movement}
                    series={[
                      { key: "received", label: "Received", color: "navy" },
                      { key: "expenses", label: "Spending", color: "gold" },
                    ]}
                  />
                </Card>
                <Card title="Expected, not yet received">
                  <p className="text-[32px] font-bold">
                    {formatMoney(s.forecast)}
                  </p>
                  <p className="text-[13px] text-ink-2">
                    A guess based on enquiries still in progress. We do not have
                    this money, so it is not counted in the totals.
                  </p>
                </Card>
              </div>
              <h2 className="text-[22px] font-bold">All money activity</h2>
              <DataTable label="entries" rows={rows} columns={columns} />
              <div className="grid grid-cols-1 gap-4 2xl:grid-cols-[3fr_2fr]">
                <TransactionsTable />
                <PermissionSummary />
              </div>
            </>
          );
        }}
      </DataState>
    </>
  );
}
