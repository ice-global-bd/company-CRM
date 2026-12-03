"use client";
import {
  ArrowDown,
  BarChart3,
  Download,
  FileText,
  RotateCcw,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, FilterSelect, PageHeader, StatCard } from "@/components/ui/card";
import { ColumnChart } from "@/components/ui/charts";
import { type Column, DataTable } from "@/components/ui/data-table";
import { DataState } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { useFinanceSummary, useList } from "@/data";
import type { Money } from "@/data/types";
import {
  PermissionSummary,
  TransactionsTable,
} from "@/features/overview/owner-panels";
import { leadName, useAccess } from "@/features/shared/lookups";
import { formatDate, formatMoney } from "@/lib/format";
import { SourceNote } from "./shared";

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
    { id: "reference", header: "Reference", value: (r) => r.reference },
    { id: "type", header: "Type", value: (r) => r.type, filter: true },
    { id: "client", header: "Client / vendor", value: (r) => r.client },
    {
      id: "category",
      header: "Category",
      value: (r) => r.category,
      filter: true,
    },
    {
      id: "amount",
      header: "Amount (demo)",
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
        eyebrow="Finance"
        title="Cash flow"
        subtitle="Actual money movement, kept apart from forecasts."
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
              onClick={() => toast("Export is not available in the demo")}
            >
              Export
            </Button>
            <LinkButton href="/finance/reconciliation">
              Reconciliation
            </LinkButton>
            <LinkButton href="/finance/accounts">Client accounts</LinkButton>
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
                type: p.kind,
                client: leadName(people, i?.leadId),
                category: "Client fees",
                amount: p.amount,
                status: p.status,
              };
            }),
            ...exp.map((e) => ({
              id: e.id,
              at: e.at,
              reference: e.id,
              type: "Expense",
              client: e.vendor,
              category: e.category,
              amount: e.amount,
              status: e.status,
            })),
          ].sort((a, b) => b.at.localeCompare(a.at));
          const card = (
            label: string,
            value: Money | null,
            icon: typeof Wallet,
            tone: "success" | "warning" | "danger" | "info" | "neutral",
            href: string,
          ) => (
            <StatCard
              tinted
              label={label}
              icon={icon}
              tone={tone}
              href={href}
              value={value && formatMoney(value)}
              hint={value ? `${range} · demo figure` : range}
            />
          );
          return (
            <>
              <div className="grid grid-cols-1 gap-4 xs:grid-cols-2 2xl:grid-cols-5">
                {card(
                  "Money received",
                  s.received,
                  ArrowDown,
                  "success",
                  "/finance/payments",
                )}
                {card(
                  "Outstanding invoices",
                  s.outstanding,
                  FileText,
                  "warning",
                  "/finance/invoices",
                )}
                {card(
                  "Expenses",
                  s.expenses,
                  Wallet,
                  "danger",
                  "/finance/expenses",
                )}
                {card(
                  "Refunds",
                  s.refunds,
                  RotateCcw,
                  "neutral",
                  "/finance/payments",
                )}
                {card(
                  "Net cash movement",
                  s.net,
                  BarChart3,
                  "info",
                  "/reports/cash-movement",
                )}
              </div>
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-[2fr_1fr]">
                <Card title="Cash movement">
                  <ColumnChart
                    label="Money received and expenses by week"
                    data={s.movement}
                    series={[
                      { key: "received", label: "Received", color: "navy" },
                      { key: "expenses", label: "Expenses", color: "gold" },
                    ]}
                  />
                </Card>
                <Card title="Forecast — not collected">
                  <p className="text-[32px] font-bold">
                    {formatMoney(s.forecast)}
                  </p>
                  <p className="text-[13px] text-ink-2">
                    Expected from open pipeline. Not money received and never
                    added to the actual totals.
                  </p>
                </Card>
              </div>
              <h2 className="text-[22px] font-bold">Transactions</h2>
              <DataTable label="transactions" rows={rows} columns={columns} />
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
