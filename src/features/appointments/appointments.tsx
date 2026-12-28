"use client";
import { ChevronLeft, ChevronRight, Plus, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import {
  Card,
  DetailList,
  FilterSelect,
  Notice,
  PageHeader,
  Segmented,
  Tabs,
  Timeline,
} from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Form } from "@/components/ui/form";
import { ConfirmDialog, Drawer } from "@/components/ui/overlay";
import { DataState } from "@/components/ui/states";
import { toast, withToast } from "@/components/ui/toast";
import { isLive as connected } from "@/config/env";
import { appointmentChannels } from "@/config/lists";
import { useList, useSave } from "@/data";
import { useCurrentUserId, usePreferences } from "@/data/preferences";
import type { Appointment, Lead } from "@/data/types";
import { leadName, useScopedLeads, useStaff } from "@/features/shared/lookups";
import { MonthGrid, shiftMonth } from "@/features/tasks/month-grid";
import {
  cn,
  dayKey,
  formatDate,
  formatDateTime,
  formatTime,
} from "@/lib/format";
import { AppointmentDialog, isLive, overlapping } from "./appointment-dialog";

const statuses = [
  "Requested",
  "Confirmed",
  "Rescheduled",
  "Cancelled",
  "No-show",
  "Attended",
];
const dayLabel = (d: string) =>
  new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(`${d}T12:00:00Z`));
const addDays = (d: string, n: number) =>
  new Date(new Date(`${d}T12:00:00Z`).getTime() + n * 86400000)
    .toISOString()
    .slice(0, 10);

const blockTone: Record<Appointment["status"], string> = {
  Requested: "border-warning bg-warning-bg",
  Confirmed: "border-success bg-success-bg",
  Rescheduled: "border-info bg-info-bg",
  Cancelled: "border-line-3 bg-neutral-bg line-through",
  "No-show": "border-danger bg-danger-bg",
  Attended: "border-success bg-surface",
};

/** Bookings are stacked in time order, never drawn on top of each other. Clashes are flagged. */
function Block({
  a,
  all,
  name,
  onOpen,
  who,
}: {
  a: Appointment;
  all: Appointment[];
  name: string;
  onOpen: () => void;
  who?: string;
}) {
  const clash =
    isLive(a) &&
    overlapping(all, a.counsellorId, a.start, a.minutes, a.id).length > 0;
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "block w-full cursor-pointer rounded-control border px-2.5 py-1.5 text-left text-[0.875rem]",
        blockTone[a.status],
      )}
    >
      <span className="block font-bold">
        {formatTime(a.start)} · {a.minutes} min
      </span>
      <span className="block truncate">{name}</span>
      <span className="block truncate text-ink-2">
        {a.status}
        {who ? ` · ${who}` : ""}
      </span>
      {clash ? (
        <span className="mt-0.5 flex items-center gap-1 font-bold text-danger">
          <TriangleAlert className="size-3" aria-hidden />
          Overlap
        </span>
      ) : null}
    </button>
  );
}

function Calendar({
  rows,
  all,
  leads,
  onOpen,
  onSlot,
}: {
  rows: Appointment[];
  all: Appointment[];
  leads: Lead[];
  onOpen: (id: string) => void;
  onSlot: (start: string) => void;
}) {
  const { users, nameOf } = useStaff();
  const [mode, setMode] = useState<"day" | "week" | "month">("week");
  const [anchor, setAnchor] = useState(() => dayKey(new Date()));
  const weekStart = addDays(
    anchor,
    -((new Date(`${anchor}T12:00:00Z`).getUTCDay() + 6) % 7),
  );
  const days =
    mode === "day"
      ? [anchor]
      : Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const onDay = (d: string) =>
    rows
      .filter((a) => dayKey(a.start) === d)
      .sort((a, b) => a.start.localeCompare(b.start));
  const step = (dir: number) =>
    setAnchor(
      mode === "month"
        ? `${shiftMonth(anchor.slice(0, 7), dir)}-01`
        : addDays(anchor, dir * (mode === "week" ? 7 : 1)),
    );
  const block = (a: Appointment, who = true) => (
    <Block
      key={a.id}
      a={a}
      all={all}
      name={leadName(leads, a.leadId)}
      who={who ? nameOf(a.counsellorId) : undefined}
      onOpen={() => onOpen(a.id)}
    />
  );
  const title =
    mode === "month"
      ? new Intl.DateTimeFormat("en-GB", {
          month: "long",
          year: "numeric",
        }).format(new Date(`${anchor}T12:00:00Z`))
      : mode === "day"
        ? dayLabel(anchor)
        : `${dayLabel(days[0] as string)} – ${dayLabel(days[6] as string)}`;
  const counsellors = users.filter((u) => u.role === "counsellor");
  const slots = [
    "10:00",
    "10:30",
    "11:00",
    "11:30",
    "12:00",
    "12:30",
    "14:00",
    "14:30",
    "15:00",
    "15:30",
    "16:00",
    "16:30",
  ];

  return (
    <Card
      title={title}
      action={
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            label="Calendar range"
            value={mode}
            options={[
              ["day", "Day"],
              ["week", "Week"],
              ["month", "Month"],
            ]}
            onChange={setMode}
          />
          <IconButton
            label="Previous"
            icon={ChevronLeft}
            onClick={() => step(-1)}
          />
          <Button size="sm" onClick={() => setAnchor(dayKey(new Date()))}>
            Today
          </Button>
          <IconButton
            label="Next"
            icon={ChevronRight}
            onClick={() => step(1)}
          />
        </div>
      }
      footer="Time zone: Asia/Dhaka"
    >
      {mode === "month" ? (
        <MonthGrid
          month={anchor.slice(0, 7)}
          render={(d) => onDay(d).map((a) => block(a, false))}
        />
      ) : mode === "week" ? (
        <div className="grid gap-2 md:grid-cols-4 2xl:grid-cols-7">
          {days.map((d) => (
            <section
              key={d}
              className={cn(
                "min-w-0 space-y-1.5 rounded-control bg-light p-2",
                d === dayKey(new Date()) && "ring-2 ring-gold",
              )}
            >
              <h3 className="text-[0.875rem] font-bold">{dayLabel(d)}</h3>
              {onDay(d).map((a) => block(a))}
              {!onDay(d).length ? (
                <p className="text-[0.8125rem] text-ink-2">No bookings</p>
              ) : null}
            </section>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <h3 className="mb-2 text-[0.875rem] font-semibold">
            Availability and bookings by counsellor
          </h3>
          <table className="w-full min-w-[560px] table-fixed text-[0.875rem]">
            <thead>
              <tr className="bg-page text-left">
                <th className="w-16 p-2">Time</th>
                {counsellors.map((c) => (
                  <th key={c.id} className="p-2">
                    {c.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {slots.map((slot) => (
                <tr key={slot} className="border-t border-line align-top">
                  <th scope="row" className="p-2 text-left">
                    {slot}
                  </th>
                  {counsellors.map((c) => {
                    const hits = onDay(anchor).filter((a) => {
                      const t = new Date(
                        new Date(a.start).getTime() + 6 * 3600000,
                      )
                        .toISOString()
                        .slice(11, 16);
                      return (
                        a.counsellorId === c.id &&
                        t >= slot &&
                        t <
                          `${slot.slice(0, 3)}${slot.endsWith("00") ? "30" : "60"}`
                      );
                    });
                    const busy =
                      overlapping(all, c.id, `${anchor}T${slot}:00+06:00`, 30)
                        .length > 0;
                    return (
                      <td key={c.id} className="space-y-1 p-1">
                        {hits.map((a) => block(a, false))}
                        {!hits.length ? (
                          busy ? (
                            <span className="block px-2 py-1 text-[0.8125rem] text-ink-2">
                              Busy
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onSlot(`${anchor}T${slot}`)}
                              className="block min-h-9 w-full cursor-pointer border border-dashed border-line-3 text-[0.8125rem] text-navy hover:bg-pale"
                            >
                              Available
                            </button>
                          )
                        ) : null}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {onDay(anchor)
            .filter((a) => {
              const h = new Date(
                new Date(a.start).getTime() + 6 * 3600000,
              ).getUTCHours();
              return h < 10 || h >= 17 || h === 13;
            })
            .map((a) => block(a))}
        </div>
      )}
    </Card>
  );
}

function Detail({
  a,
  leads,
  onClose,
}: {
  a: Appointment;
  leads: Lead[];
  onClose: () => void;
}) {
  const save = useSave("appointments");
  const { nameOf } = useStaff();
  const [action, setAction] = useState<"cancel" | "reschedule" | null>(null);
  const set = (
    status: Appointment["status"],
    extra: Partial<Appointment> = {},
  ) =>
    withToast(
      save.mutateAsync({
        id: a.id,
        patch: {
          status,
          ...extra,
          history: [
            ...a.history,
            { at: new Date().toISOString(), text: status },
          ],
        },
      }),
      `Marked ${status.toLowerCase()}`,
    ).catch(() => {});
  return (
    <Drawer
      open
      onClose={onClose}
      title={a.purpose}
      description={`${formatDateTime(a.start)} · Asia/Dhaka`}
    >
      <div className="space-y-4">
        <StatusBadge status={a.status} />
        {a.externalRef ? (
          <Notice>
            Booked on the website, reference <b>{a.externalRef}</b>. Confirm,
            move or cancel it in the website admin: the change appears here, and
            the visitor is emailed.
          </Notice>
        ) : null}
        {a.status === "Requested" && !a.externalRef ? (
          <Notice tone="warning">
            Requested / awaiting confirmation. It becomes Confirmed only when a
            calendar provider confirms (not connected).
          </Notice>
        ) : null}
        <DetailList
          columns={1}
          items={[
            [
              "Lead",
              <Link
                key="l"
                href={`/leads/${a.leadId}`}
                className="text-navy underline"
              >
                {leadName(leads, a.leadId)}
              </Link>,
            ],
            ["Counsellor", nameOf(a.counsellorId)],
            ["Meeting channel", a.channel],
            ["Length", `${a.minutes} minutes`],
            ["Notes", a.notes],
            ["Cancellation reason", a.cancelReason ?? "—"],
          ]}
        />
        {isLive(a) && !a.externalRef ? (
          <div className="flex flex-wrap gap-2">
            {a.status !== "Confirmed" ? (
              <Button variant="secondary" onClick={() => void set("Confirmed")}>
                {connected
                  ? "Mark confirmed"
                  : "Simulate calendar confirmation"}
              </Button>
            ) : null}
            <Button onClick={() => setAction("reschedule")}>Reschedule</Button>
            <Button onClick={() => void set("Attended")}>Mark attended</Button>
            <Button onClick={() => void set("No-show")}>Mark no-show</Button>
            <Button variant="danger" onClick={() => setAction("cancel")}>
              Cancel booking
            </Button>
          </div>
        ) : null}
        {a.status === "No-show" && !a.externalRef ? (
          <Notice
            action={
              <Button size="sm" onClick={() => setAction("reschedule")}>
                Offer new time
              </Button>
            }
          >
            Offer one rescheduling opportunity.
          </Notice>
        ) : null}
        <Card title="Meeting outcome and recap">
          <Form
            submitLabel="Save recap"
            initial={{ recap: a.recap ?? "" }}
            fields={[{ name: "recap", label: "Recap", type: "textarea" }]}
            onSubmit={async (v) => {
              await withToast(
                save.mutateAsync({
                  id: a.id,
                  patch: { recap: String(v.recap) },
                }),
                "Recap saved",
              );
            }}
          />
        </Card>
        <Card title="Reminder log">
          <p className="text-[0.875rem] text-ink-2">
            24 hours and 1 hour before (template). No reminders are sent in this
            demo.
          </p>
        </Card>
        <Card title="History">
          <Timeline
            items={a.history.map((h, i) => ({
              id: `${h.at}-${i}`,
              title: h.text,
              at: h.at,
            }))}
          />
        </Card>
      </div>
      <ConfirmDialog
        open={action === "cancel"}
        onClose={() => setAction(null)}
        title="Cancel booking"
        text="A reason is required."
        confirmLabel="Cancel booking"
        danger
        reason
        onConfirm={(why) => set("Cancelled", { cancelReason: why })}
      />
      {action === "reschedule" ? (
        <AppointmentDialog
          open
          appointment={a}
          onClose={() => setAction(null)}
        />
      ) : null}
    </Drawer>
  );
}

function Availability() {
  const { counsellors } = useStaff();
  return (
    <Card
      title="Availability editor"
      footer="Placeholder configuration. Saving stores nothing; real availability comes with the backend."
    >
      <Form
        submitLabel="Save availability"
        fields={[
          {
            name: "counsellor",
            label: "Counsellor",
            type: "select",
            options: counsellors,
          },
          {
            name: "days",
            label: "Working days",
            type: "chips",
            options: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
          },
          {
            name: "from",
            label: "Working hours from",
            helper: "24-hour time, for example 10:00",
          },
          { name: "to", label: "Working hours to" },
          {
            name: "slot",
            label: "Slot length (minutes)",
            type: "select",
            options: ["15", "30", "45", "60"],
          },
          { name: "capacity", label: "Capacity per slot", type: "number" },
          {
            name: "blocked",
            label: "Blocked day",
            type: "date",
            optional: true,
          },
        ]}
        initial={{ slot: "30", capacity: "1" }}
        validate={(v): Record<string, string> =>
          v.from && v.to && String(v.to) <= String(v.from)
            ? { to: "End time must be after the start time" }
            : {}
        }
        onSubmit={() =>
          toast(
            connected
              ? "Availability is not saved to the server yet."
              : "Availability noted (demo only)",
            connected,
          )
        }
      />
    </Card>
  );
}

export function Appointments() {
  const appointments = useList("appointments");
  const leads = useScopedLeads();
  const { role } = usePreferences();
  const me = useCurrentUserId();
  const { counsellors, nameOf } = useStaff();
  const [filter, setFilter] = useState({
    counsellor: "",
    status: "",
    channel: "",
  });
  const [openId, setOpenId] = useState("");
  const [booking, setBooking] = useState<{ start?: string } | null>(null);
  const columns = (people: Lead[]): Column<Appointment>[] => [
    { id: "lead", header: "Lead", value: (a) => leadName(people, a.leadId) },
    {
      id: "start",
      header: "Date and time",
      value: (a) => a.start,
      cell: (a) => (
        <span className="whitespace-nowrap">
          {formatDate(a.start)}, {formatTime(a.start)}
        </span>
      ),
    },
    { id: "purpose", header: "Purpose", value: (a) => a.purpose },
    {
      id: "counsellor",
      header: "Counsellor",
      value: (a) => nameOf(a.counsellorId),
    },
    { id: "channel", header: "Channel", value: (a) => a.channel },
    {
      id: "status",
      header: "Status",
      value: (a) => a.status,
      cell: (a) => <StatusBadge status={a.status} />,
    },
  ];

  return (
    <>
      <PageHeader
        title="Appointments"
        subtitle="All times are shown in Asia/Dhaka."
        actions={
          <Button variant="primary" icon={Plus} onClick={() => setBooking({})}>
            Book appointment
          </Button>
        }
      />
      <div className="swipe-row flex flex-wrap gap-2">
        <FilterSelect
          label="Counsellor"
          value={filter.counsellor}
          options={counsellors}
          onChange={(v) => setFilter((f) => ({ ...f, counsellor: v }))}
        />
        <FilterSelect
          label="Status"
          value={filter.status}
          options={statuses}
          onChange={(v) => setFilter((f) => ({ ...f, status: v }))}
        />
        <FilterSelect
          label="Channel"
          value={filter.channel}
          options={appointmentChannels}
          onChange={(v) => setFilter((f) => ({ ...f, channel: v }))}
        />
      </div>
      <DataState queries={[appointments, leads]}>
        {(all, people) => {
          const rows = all.filter(
            (a) =>
              (role !== "counsellor" || a.counsellorId === me) &&
              (!filter.counsellor || a.counsellorId === filter.counsellor) &&
              (!filter.status || a.status === filter.status) &&
              (!filter.channel || a.channel === filter.channel),
          );
          const today = dayKey(new Date());
          const list = (items: Appointment[]) => (
            <DataTable
              label="appointments"
              rows={items}
              columns={columns(people)}
              onOpen={(a) => setOpenId(a.id)}
              empty="No appointments in this view."
            />
          );
          const selected = all.find((a) => a.id === openId);
          return (
            <>
              <Tabs
                items={[
                  {
                    id: "calendar",
                    label: "Calendar",
                    content: (
                      <Calendar
                        rows={rows}
                        all={all}
                        leads={people}
                        onOpen={setOpenId}
                        onSlot={(start) => setBooking({ start })}
                      />
                    ),
                  },
                  {
                    id: "upcoming",
                    label: "Upcoming",
                    content: list(
                      rows
                        .filter((a) => dayKey(a.start) >= today && isLive(a))
                        .sort((a, b) => a.start.localeCompare(b.start)),
                    ),
                  },
                  {
                    id: "history",
                    label: "History",
                    content: list(
                      rows
                        .filter((a) => dayKey(a.start) < today || !isLive(a))
                        .sort((a, b) => b.start.localeCompare(a.start)),
                    ),
                  },
                  {
                    id: "availability",
                    label: "Availability",
                    content: <Availability />,
                  },
                ]}
              />
              {selected ? (
                <Detail
                  key={selected.id}
                  a={selected}
                  leads={people}
                  onClose={() => setOpenId("")}
                />
              ) : null}
            </>
          );
        }}
      </DataState>
      {booking ? (
        <AppointmentDialog
          open
          start={booking.start}
          onClose={() => setBooking(null)}
        />
      ) : null}
    </>
  );
}
