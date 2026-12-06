"use client";
import { Plus } from "lucide-react";
import { useState } from "react";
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
import { useList, useSave } from "@/data";
import type { Invoice, Lead, Payment } from "@/data/types";
import { leadName, useAccess } from "@/features/shared/lookups";
import { formatDate, formatMoney, fromDhakaInput } from "@/lib/format";
import { InvoiceDialog } from "./invoice-dialog";
import { SourceNote } from "./shared";
import { MoneyStatus, plain } from "./words";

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
            ["Bill number", invoice?.number],
            ["Amount", formatMoney(payment.amount)],
            ["Paid by", payment.method],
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
        <MoneyStatus group="bill" status={invoice.status} />
        <Card title="Bill details">
          <DetailList
            columns={1}
            items={[
              ["For", invoice.description],
              ["Visa case", invoice.caseId],
              ["Bill date", formatDate(invoice.issuedAt)],
              ["Pay by", formatDate(invoice.dueAt)],
              ["Amount", formatMoney(invoice.total)],
              ["Paid so far", formatMoney(paidMoney(invoice))],
              ["Why it was cancelled", invoice.voidReason ?? "—"],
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
                    "Bill finalised",
                  ).catch(() => {})
                }
              >
                Finalise bill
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
              Cancel bill
            </Button>
          </div>
        ) : (
          <Notice>You can look, but not change anything.</Notice>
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
                    {plain("kind", p.kind)} · {formatMoney(p.amount)}{" "}
                    <MoneyStatus group="payment" status={p.status} />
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
          description="It shows as “To be confirmed” until someone confirms the money arrived."
          submitLabel="Record payment"
          fields={[
            {
              name: "amount",
              label: `Amount (${invoice.total.currency})`,
              type: "number",
            },
            {
              name: "method",
              label: "How was it paid?",
              type: "select",
              options: ["Bank transfer", "Cash", "Mobile wallet"],
            },
            { name: "reference", label: "Bank or receipt reference number" },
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
        title="Cancel this bill"
        text="The bill stays on record, marked Cancelled."
        confirmLabel="Cancel bill"
        danger
        reason
        confirmWord="CANCEL"
        onConfirm={async (why) => {
          await withToast(
            save.mutateAsync({
              id: invoice.id,
              patch: { status: "Voided", voidReason: why },
            }),
            "Bill cancelled",
          );
          toast("The cancelled bill is kept on record");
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
    { id: "number", header: "Bill number", value: (i) => i.number },
    {
      id: "client",
      header: "Client",
      value: (i) => leadName(people, i.leadId),
      filter: true,
    },
    { id: "case", header: "Visa case", value: (i) => i.caseId ?? "" },
    {
      id: "issued",
      header: "Bill date",
      value: (i) => i.issuedAt ?? "",
      cell: (i) => formatDate(i.issuedAt),
    },
    {
      id: "due",
      header: "Pay by",
      value: (i) => i.dueAt,
      cell: (i) => formatDate(i.dueAt),
    },
    {
      id: "amount",
      header: "Amount",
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
      value: (i) => plain("bill", i.status),
      cell: (i) => <MoneyStatus group="bill" status={i.status} />,
      filter: true,
    },
  ];
  return (
    <>
      <PageHeader
        title="Bills & receipts"
        subtitle="What clients have been asked to pay, and proof of what they paid."
        actions={
          canPost ? (
            <Button
              variant="primary"
              icon={Plus}
              onClick={() => setCreating(true)}
            >
              New bill
            </Button>
          ) : null
        }
      />
      <SourceNote />
      <DataState queries={[invoices, payments, leads]}>
        {(rows, pay, people) => {
          const table = (list: Invoice[]) => (
            <DataTable
              label="bills"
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
                  { id: "all", label: "All bills", content: table(rows) },
                  {
                    id: "outstanding",
                    label: "Not yet paid",
                    content: table(
                      rows.filter((i) =>
                        ["Issued", "Partly paid", "Overdue"].includes(i.status),
                      ),
                    ),
                  },
                  {
                    id: "overdue",
                    label: "Late",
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
                            header: "Amount",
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
