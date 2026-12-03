"use client";
import { useState } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { Card, Notice, PageHeader, Tabs } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Drawer } from "@/components/ui/overlay";
import { DataState } from "@/components/ui/states";
import { useList } from "@/data";
import type { Lead, StatementLine } from "@/data/types";
import { formatDate, formatMoney } from "@/lib/format";
import { ClosedPeriod, SourceNote } from "./shared";

export function Reconciliation() {
  const lines = useList("statementLines");
  const columns: Column<StatementLine>[] = [
    { id: "line", header: "Statement line", value: (l) => l.line },
    {
      id: "date",
      header: "Date",
      value: (l) => l.at,
      cell: (l) => formatDate(l.at),
    },
    { id: "matched", header: "Matched record", value: (l) => l.matched ?? "" },
    {
      id: "difference",
      header: "Difference",
      value: (l) => l.difference?.amount ?? 0,
      cell: (l) => formatMoney(l.difference),
      align: "right",
    },
    {
      id: "state",
      header: "State",
      value: (l) => l.state,
      cell: (l) => <StatusBadge status={l.state} />,
      filter: true,
    },
  ];
  return (
    <>
      <PageHeader
        eyebrow="Finance"
        title="Reconciliation"
        subtitle="Read view. Matching happens in the accounting source."
        actions={<LinkButton href="/finance">Cash flow</LinkButton>}
      />
      <SourceNote />
      <ClosedPeriod />
      <DataState queries={[lines]}>
        {(rows) => (
          <Tabs
            items={[
              {
                id: "unmatched",
                label: "Unmatched queue",
                content: (
                  <DataTable
                    label="unmatched lines"
                    rows={rows.filter((r) => r.state !== "Matched")}
                    columns={columns}
                    empty="Everything is matched."
                  />
                ),
              },
              {
                id: "all",
                label: "All lines",
                content: (
                  <DataTable
                    label="statement lines"
                    rows={rows}
                    columns={columns}
                  />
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
        eyebrow="Finance"
        title="Client accounts"
        subtitle="Financial records by student or client. Client identity only, no counselling notes."
        actions={<LinkButton href="/finance">Cash flow</LinkButton>}
      />
      <SourceNote />
      <Notice>
        Outstanding balances are supplied by the accounting source, which is not
        configured, so they show “—”.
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
              header: "Invoices",
              value: (l) => of(l.id).length,
              align: "right",
            },
            {
              id: "overdue",
              header: "Overdue",
              value: (l) =>
                of(l.id).filter((i) => i.status === "Overdue").length,
              align: "right",
            },
            {
              id: "balance",
              header: "Outstanding balance",
              value: () => "—",
              align: "right",
            },
          ];
          const client = clients.find((c) => c.id === openId);
          return (
            <>
              <DataTable
                label="client accounts"
                rows={clients}
                columns={columns}
                onOpen={(c) => setOpenId(c.id)}
              />
              {client ? (
                <Drawer
                  open
                  onClose={() => setOpenId("")}
                  title={client.fullName}
                  description="Invoices and payments"
                >
                  <div className="space-y-3">
                    {of(client.id).map((i) => (
                      <Card
                        key={i.id}
                        title={i.number}
                        action={<StatusBadge status={i.status} />}
                      >
                        <p>
                          {formatMoney(i.total)} · due {formatDate(i.dueAt)}
                        </p>
                        <ul className="text-[13px] text-ink-2">
                          {pay
                            .filter((p) => p.invoiceId === i.id)
                            .map((p) => (
                              <li key={p.id}>
                                {p.kind} {formatMoney(p.amount)} ·{" "}
                                {formatDate(p.at)} · {p.status}
                              </li>
                            ))}
                        </ul>
                      </Card>
                    ))}
                    <LinkButton href="/finance/invoices">
                      Open invoices
                    </LinkButton>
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
