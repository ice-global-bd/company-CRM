"use client";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton, LinkButton } from "@/components/ui/button";
import { Card, Notice, PageHeader, Tabs } from "@/components/ui/card";
import { type FieldSpec, Form } from "@/components/ui/form";
import { toast } from "@/components/ui/toast";
import { env, isLive } from "@/config/env";
import {
  appointmentChannels,
  destinations,
  leadStages,
  lostReasons,
  services,
} from "@/config/lists";
import { PreferencesGrid } from "@/features/notifications/notifications";
import { useAccess } from "@/features/shared/lookups";
import { NotSavedYet } from "./account-security";

function EditableList({
  title,
  initial,
  note,
  readOnly,
}: {
  title: string;
  initial: string[];
  note?: string;
  readOnly: boolean;
}) {
  const [items, setItems] = useState(initial);
  const [next, setNext] = useState("");
  const move = (i: number, by: number) =>
    setItems((l) => {
      const c = [...l];
      const [x] = c.splice(i, 1);
      c.splice(i + by, 0, x as string);
      return c;
    });
  return (
    <Card
      title={title}
      footer={
        note ??
        (isLive
          ? "Not saved to the server yet."
          : "Edits stay on this screen only (demo).")
      }
    >
      <ul className="divide-y divide-line">
        {items.map((item, i) => (
          <li key={item} className="flex items-center gap-1 py-1">
            <span className="min-w-0 flex-1 break-words">{item}</span>
            {readOnly ? null : (
              <>
                <IconButton
                  label={`Move ${item} up`}
                  icon={ArrowUp}
                  disabled={!i}
                  onClick={() => move(i, -1)}
                />
                <IconButton
                  label={`Move ${item} down`}
                  icon={ArrowDown}
                  disabled={i === items.length - 1}
                  onClick={() => move(i, 1)}
                />
                <IconButton
                  label={`Remove ${item}`}
                  icon={Trash2}
                  onClick={() => setItems(items.filter((x) => x !== item))}
                />
              </>
            )}
          </li>
        ))}
        {!items.length ? (
          <li className="py-2 text-ink-2">Empty list.</li>
        ) : null}
      </ul>
      {readOnly ? null : (
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const v = next.trim();
            if (!v) return;
            if (items.includes(v))
              return toast("That item already exists", true);
            setItems([...items, v]);
            setNext("");
          }}
        >
          <input
            aria-label={`New item for ${title}`}
            value={next}
            onChange={(e) => setNext(e.target.value)}
            placeholder="Add item"
            className="control"
          />
          <Button type="submit">Add</Button>
        </form>
      )}
    </Card>
  );
}

function Placeholder({
  title,
  fields,
  note,
  readOnly,
}: {
  title: string;
  fields: FieldSpec[];
  note: string;
  readOnly: boolean;
}) {
  return (
    <Card title={title} footer={note}>
      <fieldset disabled={readOnly}>
        <Form
          fields={fields.map((f) => ({ ...f, optional: true }))}
          submitLabel="Save"
          onSubmit={() =>
            toast(
              isLive
                ? "Not saved: settings are not connected yet."
                : "Saved on screen only (demo)",
              isLive,
            )
          }
        />
      </fieldset>
    </Card>
  );
}

const followUps = [
  "Acknowledgement: immediately",
  "Follow-up: after 1 business day",
  "Follow-up: after about 3 days",
  "Follow-up: after about 7 days",
  "Consultation reminder: 24 hours before",
  "Consultation reminder: 1 hour before",
  "No-show: one rescheduling offer",
  "Proposal follow-up: after a few days",
];

export function SettingsView() {
  const readOnly = useAccess("settings") !== "full";
  const grid = "grid grid-cols-1 items-start gap-4 xl:grid-cols-2";
  return (
    <>
      <PageHeader
        title="Settings"
        subtitle="Configuration placeholders. Company facts are left empty until supplied."
      />
      {isLive ? <NotSavedYet /> : null}
      {readOnly ? <Notice>Read-only for your role.</Notice> : null}
      <Tabs
        items={[
          {
            id: "company",
            label: "Company",
            content: (
              <Placeholder
                readOnly={readOnly}
                title="Organisation profile"
                note="Not yet supplied by the owner."
                fields={[
                  { name: "name", label: "Legal name" },
                  { name: "address", label: "Office address" },
                  { name: "phone", label: "Phone / WhatsApp", type: "tel" },
                  { name: "email", label: "Email", type: "email" },
                  { name: "countries", label: "Service countries" },
                  {
                    name: "consultation",
                    label:
                      "Free consultation: what is included, length, exclusions",
                    type: "textarea",
                  },
                ]}
              />
            ),
          },
          {
            id: "general",
            label: "General",
            content: (
              <div className={grid}>
                <Placeholder
                  readOnly={readOnly}
                  title="Business hours and time zone"
                  note="Time zone is fixed to Asia/Dhaka in this demo."
                  fields={[
                    {
                      name: "days",
                      label: "Working days",
                      type: "chips",
                      options: [
                        "Sun",
                        "Mon",
                        "Tue",
                        "Wed",
                        "Thu",
                        "Fri",
                        "Sat",
                      ],
                      full: true,
                    },
                    { name: "hours", label: "Opening hours" },
                  ]}
                />
                <Placeholder
                  readOnly={readOnly}
                  title="Currencies"
                  note="BDT conversions are always labelled estimates."
                  fields={[
                    {
                      name: "default",
                      label: "Default currency",
                      type: "select",
                      options: ["BDT", "USD"],
                    },
                    {
                      name: "rate",
                      label: "Exchange-rate note",
                      type: "textarea",
                    },
                  ]}
                />
              </div>
            ),
          },
          {
            id: "leads",
            label: "Leads",
            content: (
              <div className={grid}>
                <EditableList
                  readOnly={readOnly}
                  title="Lead stages"
                  initial={leadStages.map((s) => s.label)}
                  note="Final stages are an open question. The board uses the configured list."
                />
                <EditableList
                  readOnly={readOnly}
                  title="Lost reasons"
                  initial={lostReasons}
                />
                <EditableList
                  readOnly={readOnly}
                  title="Destinations"
                  initial={destinations}
                />
                <EditableList
                  readOnly={readOnly}
                  title="Services"
                  initial={services}
                />
                <EditableList
                  readOnly={readOnly}
                  title="Assignment rules"
                  initial={[]}
                  note="UI list only. No assignment logic exists."
                />
              </div>
            ),
          },
          {
            id: "appointments",
            label: "Appointments",
            content: (
              <div className={grid}>
                <EditableList
                  readOnly={readOnly}
                  title="Meeting channels"
                  initial={appointmentChannels}
                />
                <Card title="Availability">
                  <p className="mb-2 text-ink-2">
                    Working hours, slots and blocked days are edited under
                    Appointments.
                  </p>
                  <LinkButton href="/appointments">
                    Open appointments
                  </LinkButton>
                </Card>
              </div>
            ),
          },
          {
            id: "templates",
            label: "Templates",
            content: (
              <div className={grid}>
                <EditableList
                  readOnly={readOnly}
                  title="Follow-up templates"
                  initial={followUps}
                  note="Proposed timings. Stops when the person opts out, books, or is out of scope."
                />
                <Placeholder
                  readOnly={readOnly}
                  title="Message templates"
                  note="Approval is required before any real use."
                  fields={[
                    { name: "en", label: "English", type: "textarea" },
                    { name: "bn", label: "Bangla", type: "textarea" },
                  ]}
                />
              </div>
            ),
          },
          {
            id: "privacy",
            label: "Privacy",
            content: (
              <Placeholder
                readOnly={readOnly}
                title="Privacy notice, consent and retention"
                note="Pending legal review."
                fields={[
                  { name: "version", label: "Notice version" },
                  {
                    name: "notice",
                    label: "Privacy notice text",
                    type: "textarea",
                  },
                  { name: "consent", label: "Consent text", type: "textarea" },
                  { name: "retention", label: "Retention period" },
                ]}
              />
            ),
          },
          {
            id: "notifications",
            label: "Notifications",
            content: <PreferencesGrid />,
          },
          {
            id: "system",
            label: "Team and system",
            content: (
              <div className={grid}>
                <Card title="Team and roles">
                  <LinkButton href="/admin/team">
                    Open team and access
                  </LinkButton>
                </Card>
                <Card
                  title="System configuration"
                  action={<Badge>{isLive ? "Connected" : "Demo build"}</Badge>}
                >
                  <p>
                    {isLive
                      ? `Data source: CRM server at ${env.apiBaseUrl}.`
                      : "Data source: in-memory mock adapter. API base URL: not configured."}
                  </p>
                </Card>
              </div>
            ),
          },
        ]}
      />
    </>
  );
}
