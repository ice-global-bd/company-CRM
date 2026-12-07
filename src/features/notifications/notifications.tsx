"use client";
import { Button } from "@/components/ui/button";
import { Card, Notice, PageHeader, Tabs } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { isLive } from "@/config/env";
import { useList, useSave } from "@/data";
import { ClientReminders } from "./client-reminders";
import { NotificationList } from "./notification-list";

const events = [
  "New unassigned lead",
  "High-priority review",
  "Booking or cancellation",
  "No-show",
  "Overdue high-priority task",
  "Escalation",
  "Payment or refund",
  "Permission change",
  "Data export",
  "Unusual sign-in",
  "Failed integration",
  "Calendar sync failure",
];
const channels = ["In-app", "Email", "Approved messaging"];

export function PreferencesGrid() {
  return (
    <Card
      title="Preferences"
      footer={
        isLive ? "Not saved to the server yet." : "Not stored in the demo."
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          toast(
            isLive
              ? "Preferences are not saved to the server yet."
              : "Preferences noted (demo only)",
            isLive,
          );
        }}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-[0.8125rem]">
            <thead>
              <tr className="bg-page text-left">
                <th className="p-2">Event</th>
                {channels.map((c) => (
                  <th key={c} className="p-2">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event} className="border-t border-line">
                  <th scope="row" className="p-2 text-left font-medium">
                    {event}
                  </th>
                  {channels.map((c) => (
                    <td key={c} className="p-1">
                      <select
                        aria-label={`${event} by ${c}`}
                        defaultValue={c === "In-app" ? "Immediate" : "Off"}
                        className="control !min-h-9"
                      >
                        <option>Off</option>
                        <option>Immediate</option>
                        <option>Daily digest</option>
                      </select>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex justify-end">
          <Button type="submit" variant="secondary">
            Save preferences
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function Notifications() {
  const list = useList("notifications");
  const save = useSave("notifications");
  const unread = list.data?.filter((n) => !n.read) ?? [];
  return (
    <>
      <PageHeader
        title="Notifications"
        actions={
          <Button
            disabled={!unread.length}
            onClick={() =>
              void Promise.all(
                unread.map((n) =>
                  save.mutateAsync({ id: n.id, patch: { read: true } }),
                ),
              ).then(
                () => toast("All marked read"),
                () => toast("Could not update", true),
              )
            }
          >
            Mark all read
          </Button>
        }
      />
      <Notice>
        External alerts stay minimal, for example “New lead assigned — open
        secure record”. No names, grades or documents.
      </Notice>
      <Tabs
        items={[
          {
            id: "clients",
            label: "Client reminders",
            content: <ClientReminders />,
          },
          {
            id: "immediate",
            label: "Immediate",
            content: (
              <Card title="Immediate">
                <NotificationList priority="Immediate" />
              </Card>
            ),
          },
          {
            id: "digest",
            label: "Daily digest",
            content: (
              <Card title="Daily digest">
                <NotificationList priority="Daily digest" />
              </Card>
            ),
          },
          {
            id: "preferences",
            label: "Preferences",
            content: <PreferencesGrid />,
          },
        ]}
      />
    </>
  );
}
