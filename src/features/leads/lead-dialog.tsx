"use client";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Notice } from "@/components/ui/card";
import {
  type FieldSpec,
  FormDialog,
  type FormValues,
} from "@/components/ui/form";
import { withToast } from "@/components/ui/toast";
import { isLive } from "@/config/env";
import { channelLabels, destinations, intakes, services } from "@/config/lists";
import { useList, useSave } from "@/data";
import type { Lead } from "@/data/types";
import { useStaff } from "@/features/shared/lookups";

const channelOptions = Object.entries(channelLabels).filter(
  ([id]) => id !== "instagram",
);

/** Add a lead, or edit one when `lead` is given. Mock only. */
export function LeadDialog({
  open,
  onClose,
  lead,
  defaultType,
}: {
  open: boolean;
  onClose: () => void;
  lead?: Lead;
  defaultType?: Lead["type"];
}) {
  const router = useRouter();
  const leads = useList("leads");
  const save = useSave("leads");
  const saveNote = useSave("notes");
  const { counsellors } = useStaff();

  const fields: FieldSpec[] = [
    { name: "fullName", label: "Full name" },
    { name: "phone", label: "Phone", type: "tel", helper: "With country code" },
    { name: "email", label: "Email", type: "email", optional: true },
    {
      name: "type",
      label: "Enquiry type",
      type: "radio",
      options: [
        ["study", "Study"],
        ["work", "Work"],
        ["general", "General"],
      ],
    },
    {
      name: "destination",
      label: "Preferred destination",
      type: "combobox",
      options: destinations,
      optional: true,
    },
    {
      name: "service",
      label: "Preferred service",
      type: "select",
      options: services,
      optional: true,
    },
    {
      name: "level",
      label: "Study level",
      type: "select",
      options: ["Foundation", "Diploma", "Bachelor's", "Master's", "PhD"],
      optional: true,
    },
    {
      name: "intake",
      label: "Intake",
      type: "select",
      options: intakes,
      optional: true,
    },
    {
      name: "source",
      label: "Source channel",
      type: "select",
      options: channelOptions as [string, string][],
    },
    {
      name: "ownerId",
      label: "Owner",
      type: "select",
      options: counsellors,
      optional: true,
    },
    {
      name: "consent",
      label: "Consent record",
      type: "select",
      options: ["Given", "Withdrawn", "Not recorded"],
    },
    ...(lead
      ? []
      : [
          {
            name: "notes",
            label: "Notes",
            type: "textarea" as const,
            optional: true,
          },
        ]),
  ];

  const initial: FormValues = lead
    ? {
        fullName: lead.fullName,
        phone: lead.phone ?? "",
        email: lead.email ?? "",
        type: lead.type,
        destination: lead.destination ?? "",
        service: lead.service ?? "",
        level: lead.level ?? "",
        intake: lead.intake ?? "",
        source: lead.source,
        ownerId: lead.ownerId ?? "",
        consent: lead.consent.status,
      }
    : {
        type: defaultType ?? "study",
        source: "manual",
        consent: "Not recorded",
      };

  return (
    <FormDialog
      key={lead?.id ?? defaultType ?? "new"}
      open={open}
      onClose={onClose}
      title={lead ? "Edit lead" : "Add new lead"}
      description={
        isLive
          ? undefined
          : "Demo only: kept in memory until the page is reloaded."
      }
      fields={fields}
      initial={initial}
      submitLabel={lead ? "Save changes" : "Add lead"}
      aside={(values) => {
        const digits = String(values.phone ?? "").replace(/\D/g, "");
        const email = String(values.email ?? "").toLowerCase();
        const matches = (leads.data ?? []).filter(
          (l) =>
            l.id !== lead?.id &&
            ((digits.length >= 9 && l.phone?.replace(/\D/g, "") === digits) ||
              (email && l.email === email)),
        );
        return matches.length ? (
          <Notice tone="warning">
            <p className="font-bold">Possible existing contact</p>
            {matches.slice(0, 3).map((m) => (
              <p key={m.id}>
                {m.fullName} · {m.id}{" "}
                <Badge tone="warning">Needs verification</Badge>
              </p>
            ))}
          </Notice>
        ) : null;
      }}
      onSubmit={async (v) => {
        const text = (name: string) =>
          String(v[name] ?? "").trim() || undefined;
        const now = new Date().toISOString();
        const patch = {
          fullName: String(v.fullName).trim(),
          phone: text("phone"),
          email: text("email"),
          type: v.type as Lead["type"],
          destination: text("destination"),
          service: text("service"),
          level: text("level"),
          intake: text("intake"),
          source: v.source as Lead["source"],
          ownerId: text("ownerId"),
          consent: {
            ...lead?.consent,
            status: v.consent as Lead["consent"]["status"],
          },
          lastActivityAt: now,
        };
        if (lead) {
          await withToast(
            save.mutateAsync({ id: lead.id, patch }),
            "Lead updated",
          );
          return;
        }
        const n = Date.now().toString().slice(-6);
        const made = await withToast(
          save.mutateAsync({
            create: {
              ...patch,
              id: isLive ? undefined : `LD-${n}`,
              contactId: `CT-${n}`,
              stageId: "new",
              createdAt: now,
            },
          }),
          "Lead added",
        );
        const note = isLive ? text("notes") : undefined;
        if (note)
          await saveNote.mutateAsync({
            create: { leadId: made.id, text: note, author: "You", at: now },
          });
        router.push(`/leads/${made.id}`);
      }}
    />
  );
}
