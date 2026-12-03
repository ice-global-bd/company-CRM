"use client";
import { UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, Notice, PageHeader, Tabs, Timeline } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { FormDialog } from "@/components/ui/form";
import { DataState, EmptyState } from "@/components/ui/states";
import { withToast } from "@/components/ui/toast";
import { roleLabels } from "@/config/lists";
import { accessFor, roleIds } from "@/config/roles";
import { useList, useSave } from "@/data";
import type { RoleId, User } from "@/data/types";
import { PermissionSummary } from "@/features/overview/owner-panels";
import { useAccess } from "@/features/shared/lookups";
import { formatDateTime } from "@/lib/format";

const overviewModules = [
  "leads",
  "inbox",
  "tasks",
  "applications",
  "finance",
  "reports",
  "team",
  "audit",
] as const;
const symbol = { full: "● Full", limited: "◐ Limited", none: "—" };

export function Team() {
  const router = useRouter();
  const users = useList("users");
  const audit = useList("audit");
  const save = useSave("users");
  const full = useAccess("team") === "full";
  const [inviting, setInviting] = useState(false);
  const columns: Column<User>[] = [
    { id: "name", header: "Name", value: (u) => u.name },
    { id: "email", header: "Email", value: (u) => u.email },
    {
      id: "role",
      header: "Role",
      value: (u) => roleLabels[u.role],
      filter: true,
    },
    { id: "scope", header: "Record scope", value: (u) => u.scope },
    {
      id: "mfa",
      header: "MFA",
      value: (u) => (u.mfa ? "On" : "Off"),
      cell: (u) => (
        <Badge tone={u.mfa ? "success" : "warning"}>
          {u.mfa ? "On" : "Off"}
        </Badge>
      ),
    },
    {
      id: "status",
      header: "Status",
      value: (u) => u.status,
      cell: (u) => <StatusBadge status={u.status} />,
      filter: true,
    },
    {
      id: "login",
      header: "Last login",
      value: (u) => u.lastLogin ?? "",
      cell: (u) => formatDateTime(u.lastLogin),
    },
    { id: "approved", header: "Approved by", value: (u) => u.approvedBy ?? "" },
  ];
  return (
    <>
      <PageHeader
        eyebrow="Admin"
        title="Team & access"
        actions={
          full ? (
            <Button
              variant="primary"
              icon={UserPlus}
              onClick={() => setInviting(true)}
            >
              Invite staff
            </Button>
          ) : null
        }
      />
      <DataState queries={[users, audit]}>
        {(rows, events) => (
          <Tabs
            items={[
              {
                id: "staff",
                label: "Staff",
                content: (
                  <DataTable
                    label="staff"
                    rows={rows}
                    columns={columns}
                    onOpen={(u) => router.push(`/admin/team/${u.id}`)}
                  />
                ),
              },
              {
                id: "permissions",
                label: "Roles and permissions",
                content: (
                  <>
                    <Card title="Navigation access by role (proposed)">
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[700px] text-[13px]">
                          <thead>
                            <tr className="bg-page text-left">
                              <th className="p-2">Role</th>
                              {overviewModules.map((m) => (
                                <th key={m} className="p-2 capitalize">
                                  {m}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {roleIds.map((r) => (
                              <tr key={r} className="h-10 border-t border-line">
                                <th scope="row" className="p-2 text-left">
                                  {roleLabels[r]}
                                </th>
                                {overviewModules.map((m) => (
                                  <td key={m} className="whitespace-nowrap p-2">
                                    {symbol[accessFor(r, m)]}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </Card>
                    <PermissionSummary />
                    <Notice tone="warning">
                      The concept summary and the proposed role limits differ
                      (for example Admin has every tick). The owner needs to
                      decide.
                    </Notice>
                  </>
                ),
              },
              {
                id: "review",
                label: "Access review",
                content: (() => {
                  const due = rows.filter((u) => u.reviewDue);
                  return due.length ? (
                    <ul className="space-y-3">
                      {due.map((u) => (
                        <li key={u.id}>
                          <Card
                            title={u.name}
                            action={<StatusBadge status={u.status} />}
                          >
                            <p>
                              {roleLabels[u.role]} · scope {u.scope}
                            </p>
                            {full ? (
                              <div className="mt-2 flex gap-2">
                                <Button
                                  variant="secondary"
                                  onClick={() =>
                                    void withToast(
                                      save.mutateAsync({
                                        id: u.id,
                                        patch: {
                                          reviewDue: false,
                                          approvedBy: "You",
                                        },
                                      }),
                                      "Access confirmed",
                                    ).catch(() => {})
                                  }
                                >
                                  Confirm
                                </Button>
                                <Button
                                  variant="danger"
                                  onClick={() =>
                                    void withToast(
                                      save.mutateAsync({
                                        id: u.id,
                                        patch: {
                                          reviewDue: false,
                                          status: "Suspended",
                                        },
                                      }),
                                      "Access revoked; sessions would be revoked",
                                    ).catch(() => {})
                                  }
                                >
                                  Revoke
                                </Button>
                              </div>
                            ) : null}
                          </Card>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyState title="No reviews due" />
                  );
                })(),
              },
              {
                id: "activity",
                label: "Team activity",
                content: (
                  <Card title="Team activity">
                    <Timeline
                      items={events
                        .filter((e) => e.source === "user")
                        .map((e) => ({
                          id: e.id,
                          title: `${e.actor}: ${e.action} (${e.object})`,
                          at: e.at,
                        }))}
                    />
                  </Card>
                ),
              },
            ]}
          />
        )}
      </DataState>
      {inviting ? (
        <FormDialog
          open
          onClose={() => setInviting(false)}
          title="Invite staff member"
          description="No invitation email is sent in the demo."
          submitLabel="Create invite"
          fields={[
            { name: "name", label: "Name" },
            { name: "email", label: "Email", type: "email" },
            {
              name: "role",
              label: "Role",
              type: "select",
              options: roleIds.map((r): [string, string] => [r, roleLabels[r]]),
            },
            {
              name: "scope",
              label: "Record scope",
              type: "select",
              options: ["Own", "Team", "All"],
            },
            { name: "reason", label: "Reason", type: "textarea" },
          ]}
          onSubmit={async (v) => {
            await withToast(
              save.mutateAsync({
                create: {
                  name: String(v.name),
                  email: String(v.email),
                  role: v.role as RoleId,
                  scope: v.scope as User["scope"],
                  mfa: false,
                  status: "Invited",
                },
              }),
              "Invite created",
            );
          }}
        />
      ) : null}
    </>
  );
}
