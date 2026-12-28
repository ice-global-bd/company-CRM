"use client";
import { Card, Notice } from "@/components/ui/card";
import { DataState, EmptyState } from "@/components/ui/states";
import { AttentionGroup, isUrgent } from "@/features/clients/attention";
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
          const due = rows.filter((v) => v.alerts.length);
          const urgent = due.filter(isUrgent);
          const soon = due.filter((v) => !isUrgent(v));
          if (!due.length) return <EmptyState title="No client reminders" />;
          return (
            <Card title={`${due.length} clients need something`}>
              <AttentionGroup
                title="Act now"
                urgent
                total={urgent.length}
                list={urgent}
              />
              <AttentionGroup
                title="Coming up"
                total={soon.length}
                list={soon}
              />
            </Card>
          );
        }}
      </DataState>
    </>
  );
}
