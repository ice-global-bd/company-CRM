"use client";
import { useRouter } from "next/navigation";
import { Notice } from "@/components/ui/card";
import { FormDialog, type FormValues } from "@/components/ui/form";
import { withToast } from "@/components/ui/toast";
import { contactMethods, destinations } from "@/config/lists";
import { visaCategoryIds, visaLabels } from "@/config/visa";
import { useList, useSave } from "@/data";
import type { Client, Lead, ServiceCase, VisaCategoryId } from "@/data/types";
import { useStaff } from "@/features/shared/lookups";
import { fromDhakaInput } from "@/lib/format";

const categoryOptions = visaCategoryIds.map((id): [string, string] => [
  id,
  visaLabels[id],
]);
const priorities = ["Low", "Normal", "High"];
const text = (v: FormValues, name: string) =>
  String(v[name] ?? "").trim() || undefined;
const stamp = () => Date.now().toString().slice(-6);

function useNewCase() {
  const types = useList("visaTypes");
  const save = useSave("cases");
  return (client: Pick<Client, "id" | "leadId">, v: FormValues) => {
    const category = v.category as VisaCategoryId;
    const now = new Date().toISOString();
    return save.mutateAsync({
      create: {
        id: `SC-${stamp()}`,
        clientId: client.id,
        leadId: client.leadId,
        category,
        serviceType: visaLabels[category],
        country: String(v.country),
        programme: text(v, "programme"),
        stage:
          types.data?.find((t) => t.id === category)?.stages[0] ?? "Assessment",
        ownerId: String(v.counsellorId),
        priority: v.priority as ServiceCase["priority"],
        status: "Active",
        createdAt: now,
        deadlines: v.deadline
          ? [
              {
                id: "d1",
                label: "Submit application",
                date: fromDhakaInput(String(v.deadline)),
                done: false,
              },
            ]
          : [],
        history: [{ at: now, text: "Case opened", actor: "You" }],
      },
    });
  };
}

/** Open another visa application for an existing client; no second profile is made. */
export function NewCaseDialog({
  client,
  onClose,
  onCreated,
}: {
  client: Client;
  onClose: () => void;
  onCreated?: (id: string) => void;
}) {
  const create = useNewCase();
  const { counsellors } = useStaff();
  return (
    <FormDialog
      open
      onClose={onClose}
      title="New visa application"
      description={`For ${client.fullName}`}
      submitLabel="Open case"
      initial={{ counsellorId: client.counsellorId, priority: client.priority }}
      fields={[
        {
          name: "category",
          label: "Visa category",
          type: "select",
          options: categoryOptions,
        },
        {
          name: "country",
          label: "Country",
          type: "combobox",
          options: destinations,
        },
        {
          name: "programme",
          label: "Programme, job or purpose",
          optional: true,
        },
        {
          name: "counsellorId",
          label: "Assigned counsellor",
          type: "select",
          options: counsellors,
        },
        {
          name: "priority",
          label: "Priority",
          type: "select",
          options: priorities,
        },
        {
          name: "deadline",
          label: "Target submission date",
          type: "date",
          optional: true,
        },
      ]}
      onSubmit={async (v) => {
        const made = await withToast(create(client, v), "Case opened");
        onCreated?.(made.id);
      }}
    />
  );
}

/**
 * Turns a lead into a client. Contact details, profile, notes, follow-ups,
 * appointments, history and files carry over because they stay on the same person record.
 */
export function ConvertDialog({
  lead,
  onClose,
}: {
  lead: Lead;
  onClose: () => void;
}) {
  const router = useRouter();
  const create = useNewCase();
  const clients = useSave("clients");
  const leads = useSave("leads");
  const documents = useList("documents");
  const saveDocument = useSave("documents");
  const activity = useSave("activities");
  const { counsellors } = useStaff();
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Convert lead to client"
      description={lead.fullName}
      submitLabel="Convert to client"
      initial={{
        category:
          lead.type === "study"
            ? "student"
            : lead.type === "work"
              ? "work"
              : "",
        country: lead.destination ?? "",
        counsellorId: lead.ownerId ?? "",
        priority: "Normal",
        fullName: lead.fullName,
        phone: lead.phone ?? "",
        email: lead.email ?? "",
      }}
      fields={[
        { name: "fullName", label: "Full name" },
        { name: "phone", label: "Phone", type: "tel" },
        { name: "email", label: "Email", type: "email", optional: true },
        {
          name: "category",
          label: "Visa category",
          type: "select",
          options: categoryOptions,
        },
        {
          name: "country",
          label: "Country",
          type: "combobox",
          options: destinations,
        },
        {
          name: "programme",
          label: "Programme, job or purpose",
          optional: true,
        },
        {
          name: "counsellorId",
          label: "Assigned counsellor",
          type: "select",
          options: counsellors,
        },
        {
          name: "priority",
          label: "Priority",
          type: "select",
          options: priorities,
        },
        {
          name: "deadline",
          label: "Target submission date",
          type: "date",
          optional: true,
        },
        {
          name: "agreed",
          label: "The client has decided to proceed with our services",
          type: "switch",
          full: true,
        },
      ]}
      validate={(v): Record<string, string> =>
        v.agreed
          ? {}
          : { agreed: "Confirm that the client has decided to proceed" }
      }
      aside={() => (
        <Notice>
          Carried over without retyping: contact details, study or work profile,
          notes, follow-ups, appointments, communication history and any files.
        </Notice>
      )}
      onSubmit={async (v) => {
        const id = `CL-${stamp()}`;
        const now = new Date().toISOString();
        const person = {
          fullName: String(v.fullName),
          phone: text(v, "phone"),
          email: text(v, "email"),
        };
        await withToast(
          clients.mutateAsync({
            create: {
              id,
              leadId: lead.id,
              ...person,
              counsellorId: String(v.counsellorId),
              teamIds: [],
              priority: v.priority as Client["priority"],
              status: "Active",
              since: now,
              convertedFromLead: true,
            },
          }),
          "Client created",
        );
        const made = await create({ id, leadId: lead.id }, v);
        await leads.mutateAsync({
          id: lead.id,
          patch: {
            ...person,
            clientId: id,
            stageId: "won",
            ownerId: String(v.counsellorId),
            lastActivityAt: now,
          },
        });
        for (const d of (documents.data ?? []).filter(
          (d) => d.leadId === lead.id,
        ))
          await saveDocument.mutateAsync({
            id: d.id,
            patch: { clientId: id, caseId: made.id },
          });
        await activity.mutateAsync({
          create: {
            leadId: lead.id,
            kind: "stage",
            text: "Converted from lead to client",
            actor: "You",
            at: now,
          },
        });
        router.push(`/clients/${id}`);
      }}
    />
  );
}

export function AddClientDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const create = useNewCase();
  const clients = useSave("clients");
  const leads = useSave("leads");
  const existing = useList("clients");
  const { counsellors } = useStaff();
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Add client"
      description="For someone who is already a client. New enquiries belong in Leads."
      submitLabel="Add client"
      initial={{ priority: "Normal" }}
      fields={[
        { name: "fullName", label: "Full name" },
        { name: "phone", label: "Phone", type: "tel" },
        { name: "email", label: "Email", type: "email", optional: true },
        {
          name: "category",
          label: "Visa category",
          type: "select",
          options: categoryOptions,
        },
        {
          name: "country",
          label: "Country",
          type: "combobox",
          options: destinations,
        },
        {
          name: "programme",
          label: "Programme, job or purpose",
          optional: true,
        },
        {
          name: "counsellorId",
          label: "Assigned counsellor",
          type: "select",
          options: counsellors,
        },
        {
          name: "priority",
          label: "Priority",
          type: "select",
          options: priorities,
        },
        {
          name: "deadline",
          label: "Target submission date",
          type: "date",
          optional: true,
        },
      ]}
      validate={(v): Record<string, string> => {
        const digits = String(v.phone ?? "").replace(/\D/g, "");
        const match =
          digits.length >= 9
            ? existing.data?.find((c) => c.phone?.replace(/\D/g, "") === digits)
            : undefined;
        return match
          ? {
              phone: `${match.fullName} already has this number. Open a new application on that profile instead.`,
            }
          : {};
      }}
      onSubmit={async (v) => {
        const n = stamp();
        const id = `CL-${n}`;
        const leadId = `LD-${n}`;
        const now = new Date().toISOString();
        const person = {
          fullName: String(v.fullName),
          phone: text(v, "phone"),
          email: text(v, "email"),
        };
        await leads.mutateAsync({
          create: {
            id: leadId,
            contactId: `CT-${n}`,
            clientId: id,
            ...person,
            type: "general",
            stageId: "won",
            ownerId: String(v.counsellorId),
            destination: String(v.country),
            source: "manual",
            consent: { status: "Not recorded" },
            createdAt: now,
            lastActivityAt: now,
          },
        });
        await withToast(
          clients.mutateAsync({
            create: {
              id,
              leadId,
              ...person,
              counsellorId: String(v.counsellorId),
              teamIds: [],
              priority: v.priority as Client["priority"],
              status: "Active",
              since: now,
              convertedFromLead: false,
            },
          }),
          "Client added",
        );
        await create({ id, leadId }, v);
        router.push(`/clients/${id}`);
      }}
    />
  );
}

export function EditClientDialog({
  client,
  onClose,
}: {
  client: Client;
  onClose: () => void;
}) {
  const save = useSave("clients");
  const leads = useSave("leads");
  const { counsellors, everyone } = useStaff();
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Edit client details"
      submitLabel="Save changes"
      initial={{
        fullName: client.fullName,
        phone: client.phone ?? "",
        email: client.email ?? "",
        dateOfBirth: client.dateOfBirth ?? "",
        nationality: client.nationality ?? "",
        passportNumber: client.passportNumber ?? "",
        passportExpiry: client.passportExpiry?.slice(0, 10) ?? "",
        address: client.address ?? "",
        emergencyContact: client.emergencyContact ?? "",
        counsellorId: client.counsellorId,
        teamIds: client.teamIds,
        priority: client.priority,
        status: client.status,
      }}
      fields={[
        { name: "fullName", label: "Full name" },
        { name: "phone", label: "Phone", type: "tel" },
        { name: "email", label: "Email", type: "email", optional: true },
        {
          name: "dateOfBirth",
          label: "Date of birth",
          type: "date",
          optional: true,
        },
        { name: "nationality", label: "Nationality", optional: true },
        { name: "passportNumber", label: "Passport number", optional: true },
        {
          name: "passportExpiry",
          label: "Passport expiry",
          type: "date",
          optional: true,
        },
        { name: "address", label: "Address", optional: true },
        {
          name: "emergencyContact",
          label: "Emergency contact",
          optional: true,
        },
        {
          name: "counsellorId",
          label: "Assigned counsellor",
          type: "select",
          options: counsellors,
        },
        {
          name: "priority",
          label: "Priority",
          type: "select",
          options: priorities,
        },
        {
          name: "status",
          label: "Client status",
          type: "select",
          options: ["Active", "On hold", "Completed", "Closed"],
        },
        {
          name: "teamIds",
          label: "Supporting team members",
          type: "chips",
          options: everyone,
          optional: true,
        },
      ]}
      onSubmit={async (v) => {
        const person = {
          fullName: String(v.fullName),
          phone: text(v, "phone"),
          email: text(v, "email"),
        };
        await withToast(
          save.mutateAsync({
            id: client.id,
            patch: {
              ...person,
              dateOfBirth: text(v, "dateOfBirth"),
              nationality: text(v, "nationality"),
              passportNumber: text(v, "passportNumber"),
              passportExpiry: v.passportExpiry
                ? fromDhakaInput(String(v.passportExpiry))
                : undefined,
              address: text(v, "address"),
              emergencyContact: text(v, "emergencyContact"),
              counsellorId: String(v.counsellorId),
              teamIds: v.teamIds as string[],
              priority: v.priority as Client["priority"],
              status: v.status as Client["status"],
            },
          }),
          "Client updated",
        );
        await leads.mutateAsync({
          id: client.leadId,
          patch: { ...person, ownerId: String(v.counsellorId) },
        });
      }}
    />
  );
}

export function DeadlineDialog({
  item,
  onClose,
}: {
  item: ServiceCase;
  onClose: () => void;
}) {
  const save = useSave("cases");
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Add deadline or important date"
      description={`${item.serviceType}, ${item.country}`}
      submitLabel="Add date"
      fields={[
        { name: "label", label: "What is due" },
        { name: "date", label: "Date", type: "date" },
      ]}
      onSubmit={async (v) => {
        await withToast(
          save.mutateAsync({
            id: item.id,
            patch: {
              deadlines: [
                ...item.deadlines,
                {
                  id: `d${stamp()}`,
                  label: String(v.label),
                  date: fromDhakaInput(String(v.date)),
                  done: false,
                },
              ],
            },
          }),
          "Date added",
        );
      }}
    />
  );
}

export function CommunicationDialog({
  client,
  onClose,
}: {
  client: Pick<Client, "leadId" | "fullName">;
  onClose: () => void;
}) {
  const activity = useSave("activities");
  const leads = useSave("leads");
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Log communication"
      description={client.fullName}
      submitLabel="Save record"
      initial={{ method: "Phone", direction: "Outgoing" }}
      fields={[
        {
          name: "method",
          label: "Method",
          type: "select",
          options: contactMethods,
        },
        {
          name: "direction",
          label: "Direction",
          type: "select",
          options: ["Outgoing", "Incoming"],
        },
        { name: "at", label: "Date and time", type: "datetime" },
        {
          name: "summary",
          label: "What was said and agreed",
          type: "textarea",
        },
      ]}
      onSubmit={async (v) => {
        const at = fromDhakaInput(String(v.at));
        await withToast(
          activity.mutateAsync({
            create: {
              leadId: client.leadId,
              kind: "reply",
              text: `${v.direction} ${String(v.method).toLowerCase()}: ${v.summary}`,
              actor: "You",
              at,
            },
          }),
          "Communication recorded",
        );
        await leads.mutateAsync({
          id: client.leadId,
          patch: { lastActivityAt: at },
        });
      }}
    />
  );
}
