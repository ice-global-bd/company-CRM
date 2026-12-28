"use client";
import Link from "next/link";
import { Avatar } from "@/components/ui/badge";
import { Card, Notice } from "@/components/ui/card";
import { DataState, EmptyState } from "@/components/ui/states";
import { useClientViews } from "@/features/clients/model";

/** Pending documents, expiring files, deadlines and overdue tasks, worked out on screen from the demo records. */
export function ClientReminders() {
  const views = useClientViews();
  return (
    <>
      <Notice>
        These reminders show in the CRM only. Sending them by email or message
        needs the backend.
      </Notice>
      <DataState queries={[views]}>
        {(rows) => {
          const due = rows
            .filter((v) => v.alerts.length)
            .sort(
              (a, b) =>
                Number(b.alerts.some((x) => x.urgent)) -
                Number(a.alerts.some((x) => x.urgent)),
            );
          if (!due.length) return <EmptyState title="No client reminders" />;
          return (
            <Card title={`${due.length} clients need something`}>
              <ul className="divide-y divide-line">
                {due.map((v) => (
                  <li key={v.client.id} className="flex gap-3 py-3">
                    <Avatar name={v.client.fullName} />
                    <div className="min-w-0 flex-1">
                    <Link
                      href={`/clients/${v.client.id}`}
                      className="font-semibold text-navy hover:underline"
                    >
                      {v.client.fullName}
                    </Link>
                    <ul className="mt-1 flex flex-wrap gap-2 text-[0.8125rem]">
                      {v.alerts.map((a) => (
                        <li
                          key={a.text}
                          className={
                            a.urgent
                              ? "rounded-full bg-danger-bg px-2.5 py-0.5 font-semibold text-danger"
                              : "rounded-full bg-warning-bg px-2.5 py-0.5 text-warning"
                          }
                        >
                          {a.text}
                        </li>
                      ))}
                    </ul>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          );
        }}
      </DataState>
    </>
  );
}
