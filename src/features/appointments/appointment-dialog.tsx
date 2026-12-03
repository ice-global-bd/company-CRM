"use client";
import { Notice } from "@/components/ui/card";
import { FormDialog, type FormValues } from "@/components/ui/form";
import { withToast } from "@/components/ui/toast";
import { appointmentChannels } from "@/config/lists";
import { useList, useSave } from "@/data";
import type { Appointment } from "@/data/types";
import {
  leadOptions,
  useScopedLeads,
  useStaff,
} from "@/features/shared/lookups";
import {
  formatDateTime,
  formatTime,
  fromDhakaInput,
  toDhakaInput,
} from "@/lib/format";

export const isLive = (a: Appointment) =>
  !["Cancelled", "No-show", "Attended"].includes(a.status);

/** Other live bookings for the same counsellor that overlap this time. */
export function overlapping(
  all: Appointment[],
  counsellorId: string,
  start: string,
  minutes: number,
  ignoreId?: string,
) {
  const from = new Date(start).getTime();
  const to = from + minutes * 60000;
  return all.filter((a) => {
    if (a.id === ignoreId || a.counsellorId !== counsellorId || !isLive(a))
      return false;
    const s = new Date(a.start).getTime();
    return s < to && s + a.minutes * 60000 > from;
  });
}

/** Book or reschedule. New bookings are always "Requested" until a calendar confirms. */
export function AppointmentDialog({
  open,
  onClose,
  appointment,
  leadId,
  start,
}: {
  open: boolean;
  onClose: () => void;
  appointment?: Appointment;
  leadId?: string;
  start?: string;
}) {
  const leads = useScopedLeads();
  const all = useList("appointments");
  const { counsellors } = useStaff();
  const save = useSave("appointments");

  const clashFor = (v: FormValues) =>
    v.counsellorId && v.start
      ? overlapping(
          all.data ?? [],
          String(v.counsellorId),
          fromDhakaInput(String(v.start)),
          Number(v.minutes || 30),
          appointment?.id,
        )
      : [];

  return (
    <FormDialog
      key={`${appointment?.id}-${leadId}-${start}`}
      open={open}
      onClose={onClose}
      title={appointment ? "Reschedule appointment" : "Book appointment"}
      description="All times are Asia/Dhaka."
      submitLabel={appointment ? "Reschedule" : "Request booking"}
      initial={{
        leadId: appointment?.leadId ?? leadId ?? "",
        purpose: appointment?.purpose ?? "Initial consultation",
        counsellorId: appointment?.counsellorId ?? "",
        start: appointment ? toDhakaInput(appointment.start) : (start ?? ""),
        minutes: String(appointment?.minutes ?? 30),
        channel: appointment?.channel ?? "",
        notes: appointment?.notes ?? "",
      }}
      fields={[
        {
          name: "leadId",
          label: "Lead",
          type: "select",
          options: leadOptions(leads.data),
        },
        { name: "purpose", label: "Purpose" },
        {
          name: "counsellorId",
          label: "Counsellor",
          type: "select",
          options: counsellors,
        },
        { name: "start", label: "Time slot", type: "datetime" },
        {
          name: "minutes",
          label: "Length (minutes)",
          type: "select",
          options: ["15", "30", "45", "60"],
        },
        {
          name: "channel",
          label: "Meeting channel",
          type: "select",
          options: appointmentChannels,
        },
        { name: "notes", label: "Notes", type: "textarea", optional: true },
      ]}
      validate={(v): Record<string, string> =>
        clashFor(v).length
          ? { start: "This counsellor already has a booking at that time" }
          : {}
      }
      aside={(v) => {
        const clash = clashFor(v);
        return clash.length ? (
          <Notice tone="danger">
            Overlaps:{" "}
            {clash
              .map((c) => `${formatDateTime(c.start)} (${c.purpose})`)
              .join("; ")}
          </Notice>
        ) : (
          <Notice>
            Shows as “Requested / awaiting confirmation” until a calendar
            provider confirms (not connected yet).
          </Notice>
        );
      }}
      onSubmit={async (v) => {
        const when = fromDhakaInput(String(v.start));
        const patch = {
          leadId: String(v.leadId),
          purpose: String(v.purpose),
          counsellorId: String(v.counsellorId),
          start: when,
          minutes: Number(v.minutes),
          channel: String(v.channel),
          notes: String(v.notes) || undefined,
        };
        const now = new Date().toISOString();
        await withToast(
          save.mutateAsync(
            appointment
              ? {
                  id: appointment.id,
                  patch: {
                    ...patch,
                    status: "Rescheduled",
                    history: [
                      ...appointment.history,
                      {
                        at: now,
                        text: `Rescheduled from ${formatDateTime(appointment.start)} to ${formatTime(when)}`,
                      },
                    ],
                  },
                }
              : {
                  create: {
                    ...patch,
                    status: "Requested",
                    history: [{ at: now, text: "Requested" }],
                  },
                },
          ),
          appointment ? "Appointment rescheduled" : "Booking requested",
        );
      }}
    />
  );
}
