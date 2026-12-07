"use client";
import { useState } from "react";
import { LinkButton } from "@/components/ui/button";
import { Card, Notice, PageHeader, Tabs } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Drawer } from "@/components/ui/overlay";
import { DataState } from "@/components/ui/states";
import { useList } from "@/data";
import type { Lead, StatementLine } from "@/data/types";
import { formatDate, formatMoney } from "@/lib/format";
import { ClosedPeriod, SourceNote } from "./shared";
import { MoneyStatus, plain } from "./words";

export function Reconciliation() {
  const lines = useList("statementLines");
  const columns: Column<StatementLine>[] = [
    { id: "line", header: "Line on bank statement", value: (l) => l.line },
    {
      id: "date",
      header: "Date",
      value: (l) => l.at,
      cell: (l) => formatDate(l.at),
    },
    {
      id: "matched",
      header: "Matching payment",
      value: (l) => l.matched ?? "",
    },
    {
      id: "difference",
      header: "Difference",
      value: (l) => l.difference?.amount ?? 0,
      cell: (l) => formatMoney(l.difference),
      align: "right",
    },
    {
      id: "state",
      header: "Result",
      value: (l) => plain("bankLine", l.state),
      cell: (l) => <MoneyStatus group="bankLine" status={l.state} />,
      filter: true,
    },
  ];
  return (
    <>
      <PageHeader
        title="Bank check"
        subtitle="Compares the bank statement with payments in the CRM. View only."
        actions={<LinkButton href="/finance">Money overview</LinkButton>}
      />
      <SourceNote />
      <ClosedPeriod />
      <DataState queries={[lines]}>
        {(rows) => (
          <Tabs
            items={[
              {
                id: "unmatched",
                label: "Needs checking",
                content: (
                  <DataTable
                    label="lines to check"
                    rows={rows.filter((r) => r.state !== "Matched")}
                    columns={columns}
                    empty="Everything matches."
                  />
                ),
              },
              {
                id: "all",
                label: "All lines",
                content: (
                  <DataTable label="bank lines" rows={rows} columns={columns} />
                ),
              },
            ]}
          />
        )}
      </DataState>
    </>
  );
}

export function ClientAccounts() {
  const leads = useList("leads");
  const invoices = useList("invoices");
  const payments = useList("payments");
  const [openId, setOpenId] = useState("");
  return (
    <>
      <PageHeader
        title="Money by client"
        subtitle="Each client's bills and payments. No counselling notes are shown."
        actions={<LinkButton href="/finance">Money overview</LinkButton>}
      />
      <SourceNote />
      <Notice>
        The total each client still owes is not worked out yet, so that column
        shows “—”. Open a client to see each bill.
      </Notice>
      <DataState queries={[leads, invoices, payments]}>
        {(people, inv, pay) => {
          const clients = people.filter((l) =>
            inv.some((i) => i.leadId === l.id),
          );
          const of = (id: string) => inv.filter((i) => i.leadId === id);
          const columns: Column<Lead>[] = [
            { id: "name", header: "Client", value: (l) => l.fullName },
            { id: "id", header: "ID", value: (l) => l.id },
            {
              id: "count",
              header: "Bills",
              value: (l) => of(l.id).length,
              align: "right",
            },
            {
              id: "overdue",
              header: "Late bills",
              value: (l) =>
                of(l.id).filter((i) => i.status === "Overdue").length,
              align: "right",
            },
            {
              id: "balance",
              header: "Still owes",
              value: () => "—",
              align: "right",
            },
          ];
          const client = clients.find((c) => c.id === openId);
          return (
            <>
              <DataTable
                label="clients with bills"
                rows={clients}
                columns={columns}
                onOpen={(c) => setOpenId(c.id)}
              />
              {client ? (
                <Drawer
                  open
                  onClose={() => setOpenId("")}
                  title={client.fullName}
                  description="Bills and payments"
                >
                  <div className="space-y-3">
                    {of(client.id).map((i) => (
                      <Card
                        key={i.id}
                        title={i.number}
                        action={<MoneyStatus group="bill" status={i.status} />}
                      >
                        <p>
                          {formatMoney(i.total)} · pay by {formatDate(i.dueAt)}
                        </p>
                        <ul className="text-[0.8125rem] text-ink-2">
                          {pay
                            .filter((p) => p.invoiceId === i.id)
                            .map((p) => (
                              <li key={p.id}>
                                {plain("kind", p.kind)} {formatMoney(p.amount)}{" "}
                                · {formatDate(p.at)} ·{" "}
                                {plain("payment", p.status)}
                              </li>
                            ))}
                        </ul>
                      </Card>
                    ))}
                    <LinkButton href="/finance/invoices">Open bills</LinkButton>
                  </div>
                </Drawer>
              ) : null}
            </>
          );
        }}
      </DataState>
    </>
  );
}
