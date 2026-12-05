"use client";
import { useState } from "react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, DetailList, Notice, PageHeader } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { FormDialog } from "@/components/ui/form";
import { Drawer } from "@/components/ui/overlay";
import { DataState } from "@/components/ui/states";
import { withToast } from "@/components/ui/toast";
import { isLive } from "@/config/env";
import { useAction, useList, useSave } from "@/data";
import type { Invoice, Payment } from "@/data/types";
import { useAccess } from "@/features/shared/lookups";
import { formatDate, formatMoney } from "@/lib/format";
import { ClosedPeriod, SourceNote } from "./shared";

export function Payments() {
  const payments = useList("payments");
  const invoices = useList("invoices");
  const save = useSave("payments");
  const { run } = useAction();
  const settle = (id: string, status: "Completed" | "Failed") =>
    void withToast(
      save.mutateAsync({ id, patch: { status } }),
      `Payment marked ${status.toLowerCase()}`,
    ).catch(() => {});
  const canPost = useAccess("finance") === "full";
  const [openId, setOpenId] = useState("");
  const [action, setAction] = useState<"Reversal" | "Refund" | null>(null);
  const columns = (inv: Invoice[]): Column<Payment>[] => [
    {
      id: "reference",
      header: "External reference",
      value: (p) => p.reference,
    },
    {
      id: "date",
      header: "Date",
      value: (p) => p.at,
      cell: (p) => formatDate(p.at),
    },
    { id: "method", header: "Method", value: (p) => p.method, filter: true },
    {
      id: "invoice",
      header: "Invoice",
      value: (p) => inv.find((i) => i.id === p.invoiceId)?.number ?? "",
    },
    { id: "kind", header: "Type", value: (p) => p.kind, filter: true },
    {
      id: "amount",
      header: isLive ? "Amount" : "Amount (demo)",
      value: (p) => p.amount.amount,
      cell: (p) => formatMoney(p.amount),
      align: "right",
    },
    {
      id: "fee",
      header: "Fee",
      value: (p) => p.fee,
      cell: (p) => formatMoney({ amount: p.fee, currency: p.amount.currency }),
      align: "right",
    },
    {
      id: "status",
      header: "Status",
      value: (p) => p.status,
      cell: (p) => <StatusBadge status={p.status} />,
      filter: true,
    },
    {
      id: "reconciled",
      header: "Reconciled",
      value: (p) => (p.reconciled ? "Yes" : "No"),
      cell: (p) => (
        <Badge tone={p.reconciled ? "success" : "warning"}>
          {p.reconciled ? "Yes" : "No"}
        </Badge>
      ),
      filter: true,
    },
  ];
  return (
    <>
      <PageHeader
        title="Payments"
        subtitle="Partial payments, reversals and refunds are separate entries."
      />
      <SourceNote />
      <ClosedPeriod />
      <DataState queries={[payments, invoices]}>
        {(rows, inv) => {
          const p = rows.find((r) => r.id === openId);
          return (
            <>
              <DataTable
                label="payments"
                rows={rows}
                columns={columns(inv)}
                onOpen={(r) => setOpenId(r.id)}
              />
              {p ? (
                <Drawer
                  open
                  onClose={() => setOpenId("")}
                  title={p.reference}
                  description={`${p.kind} · ${formatMoney(p.amount)}`}
                >
                  <div className="space-y-4">
                    <Card title="Record">
                      <DetailList
                        columns={1}
                        items={[
                          ["Date", formatDate(p.at)],
                          ["Method", p.method],
                          [
                            "Invoice",
                            inv.find((i) => i.id === p.invoiceId)?.number,
                          ],
                          ["Status", <StatusBadge key="s" status={p.status} />],
                          ["Reconciled", p.reconciled ? "Yes" : "No"],
                          ["Reason", p.reason ?? "—"],
                        ]}
                      />
                    </Card>
                    <Card title="Related entries">
                      <ul>
                        {rows
                          .filter((r) => r.invoiceId === p.invoiceId)
                          .map((r) => (
                            <li
                              key={r.id}
                              className="flex flex-wrap justify-between gap-2 border-t border-line py-2 first:border-0"
                            >
                              <span>
                                {r.reference} · {r.kind}
                                {r.id === p.id ? " (this)" : ""}
                              </span>
                              <span>{formatMoney(r.amount)}</span>
                            </li>
                          ))}
                      </ul>
                    </Card>
                    {canPost ? (
                      <div className="flex flex-wrap gap-2">
                        {p.status === "Pending" ? (
                          <>
                            <Button
                              variant="secondary"
                              onClick={() => settle(p.id, "Completed")}
                            >
                              Confirm received
                            </Button>
                            <Button onClick={() => settle(p.id, "Failed")}>
                              Mark failed
                            </Button>
                          </>
                        ) : null}
                        <Button
                          disabled={
                            p.kind !== "Payment" || p.status !== "Completed"
                          }
                          onClick={() => setAction("Reversal")}
                        >
                          Correct / Reverse
                        </Button>
                        <Button
                          disabled={
                            p.kind !== "Payment" || p.status !== "Completed"
                          }
                          onClick={() => setAction("Refund")}
                        >
                          Record refund
                        </Button>
                      </div>
                    ) : (
                      <Notice>Read-only access.</Notice>
                    )}
                  </div>
                  {action ? (
                    <FormDialog
                      open
                      onClose={() => setAction(null)}
                      title={
                        action === "Refund"
                          ? "Record refund"
                          : "Reverse payment"
                      }
                      description="A new linked entry is added. The original stays on record."
                      submitLabel={
                        action === "Refund" ? "Record refund" : "Reverse"
                      }
                      initial={{ amount: String(p.amount.amount) }}
                      fields={[
                        ...(action === "Refund"
                          ? [
                              {
                                name: "amount",
                                label: `Refund amount (${p.amount.currency})`,
                                type: "number" as const,
                              },
                            ]
                          : []),
                        { name: "reason", label: "Reason", type: "textarea" },
                      ]}
                      validate={(v): Record<string, string> =>
                        action === "Refund" &&
                        Number(v.amount) > p.amount.amount
                          ? {
                              amount:
                                "Cannot be more than the original payment",
                            }
                          : {}
                      }
                      onSubmit={async (v) => {
                        await withToast(
                          run((actions) =>
                            action === "Refund"
                              ? actions.refundPayment(
                                  p,
                                  Number(v.amount),
                                  String(v.reason),
                                )
                              : actions.reversePayment(p, String(v.reason)),
                          ),
                          `${action} entry added`,
                        );
                      }}
                    />
                  ) : null}
                </Drawer>
              ) : null}
            </>
          );
        }}
      </DataState>
    </>
  );
}
