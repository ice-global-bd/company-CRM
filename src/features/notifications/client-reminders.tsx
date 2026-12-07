"use client";
import Link from "next/link";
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
                  <li key={v.client.id} className="py-2">
                    <Link
                      href={`/clients/${v.client.id}`}
                      className="font-semibold text-navy hover:underline"
                    >
                      {v.client.fullName}
                    </Link>
                    <ul className="text-[0.8125rem]">
                      {v.alerts.map((a) => (
                        <li
                          key={a.text}
                          className={
                            a.urgent
                              ? "font-semibold text-danger"
                              : "text-warning"
                          }
                        >
                          {a.text}
                        </li>
                      ))}
                    </ul>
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
