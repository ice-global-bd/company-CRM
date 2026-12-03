"use client";
import Link from "next/link";
import { useState } from "react";
import { Avatar, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, DetailList, PageHeader, Timeline } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/overlay";
import { DataState, NotFoundState } from "@/components/ui/states";
import { withToast } from "@/components/ui/toast";
import { roleLabels } from "@/config/lists";
import { useList, useSave } from "@/data";
import type { User } from "@/data/types";
import { useAccess } from "@/features/shared/lookups";
import { formatDateTime } from "@/lib/format";
import { PermissionEditor } from "./permission-editor";

export function StaffProfile({ id }: { id: string }) {
  const users = useList("users");
  const audit = useList("audit");
  const leads = useList("leads");
  const tasks = useList("tasks");
  const save = useSave("users");
  const full = useAccess("team") === "full";
  const [status, setStatus] = useState<User["status"] | null>(null);
  return (
    <DataState queries={[users, audit, leads, tasks]}>
      {(rows, events, leadRows, taskRows) => {
        const u = rows.find((r) => r.id === id);
        if (!u) return <NotFoundState what="Staff member" />;
        return (
          <>
            <nav aria-label="Breadcrumb" className="text-[13px]">
              <Link
                href="/admin/team"
                className="font-semibold text-navy underline"
              >
                Team & access
              </Link>{" "}
              / {u.name}
            </nav>
            <PageHeader
              eyebrow={roleLabels[u.role]}
              title={u.name}
              subtitle={u.email}
              actions={
                full ? (
                  u.status === "Active" || u.status === "Invited" ? (
                    <>
                      <Button onClick={() => setStatus("Suspended")}>
                        Suspend
                      </Button>
                      <Button
                        variant="danger"
                        onClick={() => setStatus("Deactivated")}
                      >
                        Deactivate
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="secondary"
                      onClick={() => setStatus("Active")}
                    >
                      Reactivate
                    </Button>
                  )
                ) : null
              }
            />
            <Card title="Profile" action={<StatusBadge status={u.status} />}>
              <div className="flex flex-wrap gap-4">
                <Avatar name={u.name} size="lg" />
                <div className="min-w-0 flex-1">
                  <DetailList
                    items={[
                      ["Role", roleLabels[u.role]],
                      ["Record scope", u.scope],
                      ["Multi-factor", u.mfa ? "On" : "Off"],
                      ["Last login", formatDateTime(u.lastLogin)],
                      ["Approved by", u.approvedBy],
                      [
                        "Assigned leads",
                        String(
                          leadRows.filter((l) => l.ownerId === u.id).length,
                        ),
                      ],
                      [
                        "Open tasks",
                        String(
                          taskRows.filter(
                            (t) => t.ownerId === u.id && t.state !== "Done",
                          ).length,
                        ),
                      ],
                    ]}
                  />
                </div>
              </div>
            </Card>
            <PermissionEditor
              key={`${u.id}-${u.role}-${u.scope}`}
              user={u}
              readOnly={!full}
            />
            <Card title="Activity">
              <Timeline
                items={events
                  .filter((e) => e.actor === u.name || e.object === u.name)
                  .map((e) => ({
                    id: e.id,
                    title: `${e.action}: ${e.object}`,
                    at: e.at,
                    meta: e.actor,
                  }))}
              />
            </Card>
            {status ? (
              <ConfirmDialog
                open
                onClose={() => setStatus(null)}
                title={`${status === "Active" ? "Reactivate" : status === "Suspended" ? "Suspend" : "Deactivate"} ${u.name}`}
                text={
                  status === "Active"
                    ? "Access will be restored."
                    : "Sessions will be revoked."
                }
                confirmLabel="Confirm"
                danger={status !== "Active"}
                reason
                confirmWord={
                  status === "Deactivated" ? "DEACTIVATE" : undefined
                }
                onConfirm={async () => {
                  await withToast(
                    save.mutateAsync({ id: u.id, patch: { status } }),
                    "Status updated",
                  );
                }}
              />
            ) : null}
          </>
        );
      }}
    </DataState>
  );
}
