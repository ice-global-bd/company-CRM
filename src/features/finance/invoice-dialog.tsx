"use client";
import { FormDialog } from "@/components/ui/form";
import { withToast } from "@/components/ui/toast";
import { isLive } from "@/config/env";
import { useSave } from "@/data";
import { leadOptions, useScopedLeads } from "@/features/shared/lookups";
import { fromDhakaInput } from "@/lib/format";

export function InvoiceDialog({
  open,
  onClose,
  leadId,
}: {
  open: boolean;
  onClose: () => void;
  leadId?: string;
}) {
  const leads = useScopedLeads();
  const save = useSave("invoices");
  return (
    <FormDialog
      key={leadId}
      open={open}
      onClose={onClose}
      title="New bill"
      description={
        isLive
          ? "The bill gets its number when you finalise it."
          : "Sample only. The bill is saved as “Not finalised”."
      }
      submitLabel="Save bill"
      initial={{ leadId: leadId ?? "", currency: "BDT" }}
      fields={[
        {
          name: "leadId",
          label: "Client",
          type: "select",
          options: leadOptions(leads.data),
        },
        { name: "description", label: "What is the bill for?" },
        {
          name: "currency",
          label: "Currency",
          type: "select",
          options: ["BDT", "USD", "AUD", "CAD", "EUR"],
        },
        { name: "amount", label: "Amount", type: "number" },
        { name: "dueAt", label: "Pay by", type: "date" },
      ]}
      onSubmit={async (v) => {
        await withToast(
          save.mutateAsync({
            create: {
              number: `DEMO-DRAFT-${Date.now().toString().slice(-4)}`,
              leadId: String(v.leadId),
              description: String(v.description),
              total: { amount: Number(v.amount), currency: String(v.currency) },
              paid: 0,
              status: "Draft",
              dueAt: fromDhakaInput(String(v.dueAt)),
            },
          }),
          "Bill saved",
        );
      }}
    />
  );
}
