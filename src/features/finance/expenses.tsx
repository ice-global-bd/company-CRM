"use client";
import { FileText, Plus } from "lucide-react";
import { useState } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, DetailList, Notice, PageHeader } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { FormDialog } from "@/components/ui/form";
import { ConfirmDialog, Drawer } from "@/components/ui/overlay";
import { DataState } from "@/components/ui/states";
import { withToast } from "@/components/ui/toast";
import { isLive } from "@/config/env";
import { useList, useSave } from "@/data";
import { useCurrentUserId } from "@/data/preferences";
import type { Expense } from "@/data/types";
import { useAccess, useStaff } from "@/features/shared/lookups";
import { formatDate, formatMoney, fromDhakaInput } from "@/lib/format";
import { SourceNote } from "./shared";

export function Expenses() {
  const expenses = useList("expenses");
  const save = useSave("expenses");
  const me = useCurrentUserId();
  const { nameOf } = useStaff();
  const canPost = useAccess("finance") === "full";
  const [openId, setOpenId] = useState("");
  const [creating, setCreating] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const columns: Column<Expense>[] = [
    { id: "vendor", header: "Vendor", value: (e) => e.vendor },
    {
      id: "date",
      header: "Date",
      value: (e) => e.at,
      cell: (e) => formatDate(e.at),
    },
    {
      id: "category",
      header: "Category",
      value: (e) => e.category,
      filter: true,
    },
    { id: "purpose", header: "Purpose", value: (e) => e.purpose },
    {
      id: "amount",
      header: isLive ? "Amount" : "Amount (demo)",
      value: (e) => e.amount.amount,
      cell: (e) => formatMoney(e.amount),
      align: "right",
    },
    {
      id: "evidence",
      header: "Evidence",
      value: (e) => e.evidence ?? "Missing",
    },
    {
      id: "submitter",
      header: "Submitter",
      value: (e) => nameOf(e.submitterId),
    },
    {
      id: "approver",
      header: "Approver",
      value: (e) => (e.approverId ? nameOf(e.approverId) : ""),
    },
    {
      id: "status",
      header: "Status",
      value: (e) => e.status,
      cell: (e) => <StatusBadge status={e.status} />,
      filter: true,
    },
  ];
  return (
    <>
      <PageHeader
        title="Expenses"
        actions={
          canPost ? (
            <Button
              variant="primary"
              icon={Plus}
              onClick={() => setCreating(true)}
            >
              Submit expense
            </Button>
          ) : null
        }
      />
      <SourceNote />
      <DataState queries={[expenses]}>
        {(rows) => {
          const e = rows.find((r) => r.id === openId);
          const own = e?.submitterId === me;
          const decide = (status: Expense["status"], reason?: string) =>
            withToast(
              save.mutateAsync({
                id: openId,
                patch: { status, approverId: me, reason },
              }),
              `Expense ${status.toLowerCase()}`,
            );
          return (
            <>
              <DataTable
                label="expenses"
                rows={rows}
                columns={columns}
                onOpen={(r) => setOpenId(r.id)}
              />
              {e ? (
                <Drawer
                  open
                  onClose={() => setOpenId("")}
                  title={e.vendor}
                  description={`${e.category} · ${formatMoney(e.amount)}`}
                >
                  <div className="space-y-4">
                    <StatusBadge status={e.status} />
                    <DetailList
                      columns={1}
                      items={[
                        ["Purpose", e.purpose],
                        ["Date", formatDate(e.at)],
                        ["Submitter", nameOf(e.submitterId)],
                        [
                          "Approver",
                          e.approverId
                            ? nameOf(e.approverId)
                            : "Not yet decided",
                        ],
                        ["Rejection reason", e.reason ?? "—"],
                      ]}
                    />
                    <Card title="Evidence">
                      {e.evidence ? (
                        <div className="rounded-card bg-neutral-bg p-6 text-center">
                          <FileText
                            className="mx-auto size-8 text-navy"
                            aria-hidden
                          />
                          <p>{e.evidence}</p>
                          <p className="text-xs text-ink-2">
                            {isLive
                              ? "File name only; the file is not stored"
                              : "Mock preview"}
                          </p>
                        </div>
                      ) : (
                        <Notice tone="warning">No evidence attached.</Notice>
                      )}
                    </Card>
                    {canPost && e.status === "Submitted" ? (
                      <>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="secondary"
                            disabled={own}
                            aria-describedby={own ? "own-note" : undefined}
                            onClick={() =>
                              void decide("Approved").catch(() => {})
                            }
                          >
                            Approve
                          </Button>
                          <Button
                            variant="danger"
                            disabled={own}
                            onClick={() => setRejecting(true)}
                          >
                            Reject
                          </Button>
                        </div>
                        {own ? (
                          <p id="own-note" className="text-[13px] text-warning">
                            You submitted this expense, so another person must
                            decide it.
                          </p>
                        ) : null}
                      </>
                    ) : null}
                  </div>
                  <ConfirmDialog
                    open={rejecting}
                    onClose={() => setRejecting(false)}
                    title="Reject expense"
                    text="Give a reason for the submitter."
                    confirmLabel="Reject"
                    danger
                    reason
                    onConfirm={(why) => decide("Rejected", why)}
                  />
                </Drawer>
              ) : null}
            </>
          );
        }}
      </DataState>
      {creating ? (
        <FormDialog
          open
          onClose={() => setCreating(false)}
          title="Submit expense"
          submitLabel="Submit for approval"
          initial={{ currency: "BDT" }}
          fields={[
            { name: "at", label: "Date", type: "date" },
            {
              name: "category",
              label: "Category",
              type: "select",
              options: ["Office", "Marketing", "Travel", "Software", "Other"],
            },
            { name: "vendor", label: "Vendor" },
            { name: "purpose", label: "Purpose" },
            {
              name: "currency",
              label: "Currency",
              type: "select",
              options: ["BDT", "USD"],
            },
            { name: "amount", label: "Amount", type: "number" },
            {
              name: "evidence",
              label: "Evidence",
              type: "file",
              optional: true,
            },
          ]}
          onSubmit={async (v) => {
            await withToast(
              save.mutateAsync({
                create: {
                  at: fromDhakaInput(String(v.at)),
                  category: String(v.category),
                  vendor: String(v.vendor),
                  purpose: String(v.purpose),
                  amount: {
                    amount: Number(v.amount),
                    currency: String(v.currency),
                  },
                  evidence: String(v.evidence) || undefined,
                  submitterId: me,
                  status: "Submitted",
                },
              }),
              "Expense submitted",
            );
          }}
        />
      ) : null}
    </>
  );
}
