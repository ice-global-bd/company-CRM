"use client";
import { Plus } from "lucide-react";
import { useState } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  DetailList,
  Notice,
  PageHeader,
  Tabs,
} from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { FormDialog } from "@/components/ui/form";
import { ConfirmDialog, Dialog, Drawer } from "@/components/ui/overlay";
import { DataState } from "@/components/ui/states";
import { toast, withToast } from "@/components/ui/toast";
import { isLive } from "@/config/env";
import { useList, useSave } from "@/data";
import type { Invoice, Lead, Payment } from "@/data/types";
import { leadName, useAccess } from "@/features/shared/lookups";
import { formatDate, formatMoney, fromDhakaInput } from "@/lib/format";
import { InvoiceDialog } from "./invoice-dialog";
import { SourceNote } from "./shared";

const paidMoney = (i: Invoice) => ({
  amount: i.paid,
  currency: i.total.currency,
});

function ReceiptPreview({
  payment,
  invoice,
  client,
  onClose,
}: {
  payment: Payment;
  invoice?: Invoice;
  client: string;
  onClose: () => void;
}) {
  return (
    <Dialog open onClose={onClose} title={`Receipt ${payment.receiptNo}`}>
      <div className="space-y-3 border border-dashed border-line-3 p-4">
        <p className="text-center font-bold text-danger">
          SAMPLE — NOT A VALID RECEIPT
        </p>
        <DetailList
          items={[
            ["Client", client],
            ["Invoice", invoice?.number],
            ["Amount", formatMoney(payment.amount)],
            ["Method", payment.method],
            ["Date", formatDate(payment.at)],
            ["Organisation details", "Placeholder — not yet supplied"],
          ]}
        />
      </div>
    </Dialog>
  );
}

function InvoiceDrawer({
  invoice,
  client,
  payments,
  canPost,
  onClose,
}: {
  invoice: Invoice;
  client: string;
  payments: Payment[];
  canPost: boolean;
  onClose: () => void;
}) {
  const save = useSave("invoices");
  const addPayment = useSave("payments");
  const [action, setAction] = useState<"pay" | "void" | null>(null);
  const [receipt, setReceipt] = useState<Payment | null>(null);
  const posted = invoice.status !== "Draft";
  const voided = invoice.status === "Voided";
  return (
    <Drawer open onClose={onClose} title={invoice.number} description={client}>
      <div className="space-y-4">
        <StatusBadge status={invoice.status} />
        <Card title="Preview">
          <DetailList
            columns={1}
            items={[
              ["Description", invoice.description],
              ["Service case", invoice.caseId],
              ["Issued", formatDate(invoice.issuedAt)],
              ["Due", formatDate(invoice.dueAt)],
              ["Amount", formatMoney(invoice.total)],
              ["Paid", formatMoney(paidMoney(invoice))],
              ["Void reason", invoice.voidReason ?? "—"],
            ]}
          />
        </Card>
        {canPost ? (
          <div className="flex flex-wrap gap-2">
            {!posted ? (
              <Button
                variant="secondary"
                onClick={() =>
                  void withToast(
                    save.mutateAsync({
                      id: invoice.id,
                      patch: {
                        status: "Issued",
                        issuedAt: new Date().toISOString(),
                      },
                    }),
                    "Invoice issued",
                  ).catch(() => {})
                }
              >
                Issue invoice
              </Button>
            ) : null}
            <Button
              disabled={!posted || voided || invoice.status === "Completed"}
              onClick={() => setAction("pay")}
            >
              Record payment
            </Button>
            <Button
              variant="danger"
              disabled={!posted || voided}
              onClick={() => setAction("void")}
            >
              Void
            </Button>
          </div>
        ) : (
          <Notice>Read-only access.</Notice>
        )}
        <Card title="Payments and receipts">
          {payments.length ? (
            <ul className="divide-y divide-line">
              {payments.map((p) => (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2"
                >
                  <span>
                    {p.kind} · {formatMoney(p.amount)}{" "}
                    <StatusBadge status={p.status} />
                  </span>
                  {p.receiptNo ? (
                    <Button size="sm" onClick={() => setReceipt(p)}>
                      View receipt
                    </Button>
                  ) : canPost &&
                    p.kind === "Payment" &&
                    p.status === "Completed" ? (
                    <Button
                      size="sm"
                      onClick={() =>
                        void withToast(
                          addPayment.mutateAsync({
                            id: p.id,
                            patch: { receiptNo: `DEMO-RCT-${p.id.slice(-3)}` },
                          }),
                          "Receipt issued",
                        ).catch(() => {})
                      }
                    >
                      Issue receipt
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-2">No payments recorded.</p>
          )}
        </Card>
      </div>
      {action === "pay" ? (
        <FormDialog
          open
          onClose={() => setAction(null)}
          title="Record payment"
          description="Added as a pending, unreconciled entry. The invoice balance is calculated by the accounting source, not here."
          submitLabel="Record payment"
          fields={[
            {
              name: "amount",
              label: `Amount (${invoice.total.currency})`,
              type: "number",
            },
            {
              name: "method",
              label: "Method",
              type: "select",
              options: ["Bank transfer", "Cash", "Mobile wallet"],
            },
            { name: "reference", label: "External reference" },
            { name: "at", label: "Date", type: "date" },
          ]}
          validate={(v): Record<string, string> =>
            v.amount && Number(v.amount) <= 0
              ? { amount: "Amount must be more than 0" }
              : {}
          }
          onSubmit={async (v) => {
            await withToast(
              addPayment.mutateAsync({
                create: {
                  invoiceId: invoice.id,
                  amount: {
                    amount: Number(v.amount),
                    currency: invoice.total.currency,
                  },
                  method: String(v.method),
                  reference: String(v.reference),
                  at: fromDhakaInput(String(v.at)),
                  fee: 0,
                  kind: "Payment",
                  status: "Pending",
                  reconciled: false,
                },
              }),
              "Payment recorded",
            );
          }}
        />
      ) : null}
      <ConfirmDialog
        open={action === "void"}
        onClose={() => setAction(null)}
        title="Void invoice"
        text="The original stays visible, marked Voided."
        confirmLabel="Void invoice"
        danger
        reason
        confirmWord="VOID"
        onConfirm={async (why) => {
          await withToast(
            save.mutateAsync({
              id: invoice.id,
              patch: { status: "Voided", voidReason: why },
            }),
            "Invoice voided",
          );
          toast("Voiding is recorded, never deleted");
        }}
      />
      {receipt ? (
        <ReceiptPreview
          payment={receipt}
          invoice={invoice}
          client={client}
          onClose={() => setReceipt(null)}
        />
      ) : null}
    </Drawer>
  );
}

export function Invoices() {
  const invoices = useList("invoices");
  const payments = useList("payments");
  const leads = useList("leads");
  const canPost = useAccess("finance") === "full";
  const [openId, setOpenId] = useState("");
  const [creating, setCreating] = useState(false);
  const [receipt, setReceipt] = useState<Payment | null>(null);
  const columns = (people: Lead[]): Column<Invoice>[] => [
    { id: "number", header: "Number", value: (i) => i.number },
    {
      id: "client",
      header: "Client",
      value: (i) => leadName(people, i.leadId),
      filter: true,
    },
    { id: "case", header: "Service case", value: (i) => i.caseId ?? "" },
    {
      id: "issued",
      header: "Issued",
      value: (i) => i.issuedAt ?? "",
      cell: (i) => formatDate(i.issuedAt),
    },
    {
      id: "due",
      header: "Due",
      value: (i) => i.dueAt,
      cell: (i) => formatDate(i.dueAt),
    },
    {
      id: "amount",
      header: isLive ? "Amount" : "Amount (demo)",
      value: (i) => i.total.amount,
      cell: (i) => formatMoney(i.total),
      align: "right",
    },
    {
      id: "paid",
      header: "Paid",
      value: (i) => i.paid,
      cell: (i) => formatMoney(paidMoney(i)),
      align: "right",
    },
    {
      id: "status",
      header: "Status",
      value: (i) => i.status,
      cell: (i) => <StatusBadge status={i.status} />,
      filter: true,
    },
  ];
  return (
    <>
      <PageHeader
        title="Invoices & receipts"
        actions={
          canPost ? (
            <Button
              variant="primary"
              icon={Plus}
              onClick={() => setCreating(true)}
            >
              New invoice
            </Button>
          ) : null
        }
      />
      <SourceNote />
      <DataState queries={[invoices, payments, leads]}>
        {(rows, pay, people) => {
          const table = (list: Invoice[]) => (
            <DataTable
              label="invoices"
              rows={list}
              columns={columns(people)}
              onOpen={(i) => setOpenId(i.id)}
            />
          );
          const receipts = pay.filter((p) => p.receiptNo);
          const clientOf = (invoiceId: string) =>
            leadName(people, rows.find((i) => i.id === invoiceId)?.leadId);
          const selected = rows.find((i) => i.id === openId);
          return (
            <>
              <Tabs
                items={[
                  { id: "all", label: "All invoices", content: table(rows) },
                  {
                    id: "outstanding",
                    label: "Outstanding",
                    content: table(
                      rows.filter((i) =>
                        ["Issued", "Partly paid", "Overdue"].includes(i.status),
                      ),
                    ),
                  },
                  {
                    id: "overdue",
                    label: "Overdue",
                    content: table(rows.filter((i) => i.status === "Overdue")),
                  },
                  {
                    id: "receipts",
                    label: "Receipts",
                    content: (
                      <DataTable
                        label="receipts"
                        rows={receipts}
                        onOpen={setReceipt}
                        columns={[
                          {
                            id: "number",
                            header: "Receipt",
                            value: (p) => p.receiptNo ?? "",
                          },
                          {
                            id: "client",
                            header: "Client",
                            value: (p) => clientOf(p.invoiceId),
                          },
                          {
                            id: "date",
                            header: "Date",
                            value: (p) => p.at,
                            cell: (p) => formatDate(p.at),
                          },
                          {
                            id: "amount",
                            header: isLive ? "Amount" : "Amount (demo)",
                            value: (p) => p.amount.amount,
                            cell: (p) => formatMoney(p.amount),
                            align: "right",
                          },
                        ]}
                      />
                    ),
                  },
                ]}
              />
              {selected ? (
                <InvoiceDrawer
                  invoice={selected}
                  client={leadName(people, selected.leadId)}
                  payments={pay.filter((p) => p.invoiceId === selected.id)}
                  canPost={canPost}
                  onClose={() => setOpenId("")}
                />
              ) : null}
              {receipt ? (
                <ReceiptPreview
                  payment={receipt}
                  invoice={rows.find((i) => i.id === receipt.invoiceId)}
                  client={clientOf(receipt.invoiceId)}
                  onClose={() => setReceipt(null)}
                />
              ) : null}
            </>
          );
        }}
      </DataState>
      {creating ? (
        <InvoiceDialog open onClose={() => setCreating(false)} />
      ) : null}
    </>
  );
}
