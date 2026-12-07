"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, Notice } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/overlay";
import { withToast } from "@/components/ui/toast";
import { isLive } from "@/config/env";
import { roleLabels } from "@/config/lists";
import { accessFor, type ModuleKey, roleIds } from "@/config/roles";
import { useAction, useSave } from "@/data";
import type { RoleId, User } from "@/data/types";

const modules: [ModuleKey, string][] = [
  ["leads", "Leads & clients"],
  ["inbox", "Inbox"],
  ["tasks", "Tasks & appointments"],
  ["applications", "Applications"],
  ["finance", "Finance"],
  ["reports", "Reports"],
  ["knowledge", "Knowledge"],
  ["integrations", "Integrations"],
  ["team", "Team & access"],
  ["audit", "Audit log"],
];
const actions = [
  "View",
  "Create",
  "Edit",
  "Assign",
  "Export",
  "Approve",
  "Post payment",
  "Refund",
  "Delete / void",
  "Manage permissions",
];
const sensitive = ["Export", "Post payment", "Refund", "Manage permissions"];

/** Placeholder defaults derived from the proposed role matrix. The owner has not confirmed them. */
function defaults(role: RoleId) {
  const set = new Set<string>();
  for (const [key] of modules) {
    const access = accessFor(role, key);
    if (access === "none") continue;
    set.add(`${key}:View`);
    if (access === "full" && role !== "reviewer")
      for (const a of ["Create", "Edit"]) set.add(`${key}:${a}`);
  }
  return set;
}

export function PermissionEditor({
  user,
  readOnly,
}: {
  user: User;
  readOnly: boolean;
}) {
  const { run } = useAction();
  const log = useSave("audit");
  const [role, setRole] = useState(user.role);
  const [scope, setScope] = useState(user.scope);
  const [original, setOriginal] = useState(() => defaults(user.role));
  const [grants, setGrants] = useState(original);
  const [confirming, setConfirming] = useState(false);
  const diff = [
    ...(role !== user.role
      ? [`Role: ${roleLabels[user.role]} → ${roleLabels[role]}`]
      : []),
    ...(scope !== user.scope ? [`Record scope: ${user.scope} → ${scope}`] : []),
    ...[...grants]
      .filter((g) => !original.has(g))
      .map((g) => `Added: ${g.replace(":", " · ")}`),
    ...[...original]
      .filter((g) => !grants.has(g))
      .map((g) => `Removed: ${g.replace(":", " · ")}`),
  ];
  // The server has no second-approver step yet; only an owner may grant these roles.
  const needsSecond =
    !isLive &&
    (role === "owner" ||
      role === "sysadmin" ||
      [...grants].some(
        (g) => !original.has(g) && sensitive.includes(g.split(":")[1] ?? ""),
      ));

  return (
    <Card
      title="Access"
      footer={
        isLive
          ? "The server enforces what each role may do; the boxes are shown for reference. A second approver is not built yet."
          : "Placeholder permissions awaiting the owner's decision. Real enforcement happens on the server later."
      }
    >
      <div className="mb-3 flex flex-wrap gap-3">
        <label className="text-[0.8125rem] font-semibold">
          Role
          <select
            disabled={readOnly}
            className="control mt-1"
            value={role}
            onChange={(e) => {
              const next = e.target.value as RoleId;
              setRole(next);
              setGrants(defaults(next));
            }}
          >
            {roleIds.map((r) => (
              <option key={r} value={r}>
                {roleLabels[r]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[0.8125rem] font-semibold">
          Record scope
          <select
            disabled={readOnly}
            className="control mt-1"
            value={scope}
            onChange={(e) => setScope(e.target.value as User["scope"])}
          >
            <option>Own</option>
            <option>Team</option>
            <option>All</option>
          </select>
        </label>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-[0.75rem]">
          <thead>
            <tr className="bg-page">
              <th className="sticky left-0 bg-page p-2 text-left">Module</th>
              {actions.map((a) => (
                <th key={a} className="p-1">
                  {a}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {modules.map(([key, label]) => (
              <tr key={key} className="h-10 border-t border-line">
                <th
                  scope="row"
                  className="sticky left-0 bg-surface p-2 text-left"
                >
                  {label}
                </th>
                {actions.map((a) => {
                  const id = `${key}:${a}`;
                  const impossible =
                    (key === "audit" && a !== "View" && a !== "Export") ||
                    (["Post payment", "Refund"].includes(a) &&
                      key !== "finance") ||
                    (a === "Manage permissions" && key !== "team");
                  return (
                    <td key={a} className="text-center">
                      {impossible ? (
                        <span className="text-line-3">—</span>
                      ) : (
                        <input
                          type="checkbox"
                          aria-label={`${label}: ${a}`}
                          disabled={readOnly || isLive}
                          checked={grants.has(id)}
                          onChange={(e) =>
                            setGrants((g) => {
                              const next = new Set(g);
                              if (e.target.checked) next.add(id);
                              else next.delete(id);
                              return next;
                            })
                          }
                          className="size-4 accent-navy"
                        />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {readOnly ? (
        <p className="mt-2 text-[0.8125rem] text-ink-2">
          Your role can view but not change access.
        </p>
      ) : (
        <div className="mt-3 flex justify-end gap-2">
          <Button
            disabled={!diff.length}
            onClick={() => {
              setRole(user.role);
              setScope(user.scope);
              setGrants(original);
            }}
          >
            Reset
          </Button>
          <Button
            variant="secondary"
            disabled={!diff.length}
            onClick={() => setConfirming(true)}
          >
            Review change
          </Button>
        </div>
      )}
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Confirm access change"
        text="Every access change needs a reason."
        confirmLabel={needsSecond ? "Send for second approval" : "Apply change"}
        reason
        onConfirm={async (why) => {
          if (!needsSecond) {
            await withToast(
              run((x) => x.changeAccess(user, { role, scope }, why)),
              "Access updated",
            );
            setOriginal(grants);
            return;
          }
          await withToast(
            log.mutateAsync({
              create: {
                at: new Date().toISOString(),
                actor: "You",
                action: "Requested access change",
                object: user.name,
                before: `${roleLabels[user.role]}, ${user.scope}`,
                after: `${roleLabels[role]}, ${scope}`,
                reason: why,
                source: "user",
              },
            }),
            "Sent for second approval",
          );
          setRole(user.role);
          setScope(user.scope);
          setGrants(original);
        }}
      >
        <div className="max-h-48 overflow-y-auto rounded-card bg-light p-3 text-[0.8125rem]">
          <p className="font-bold">Previous → new</p>
          <ul>
            {diff.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </div>
        {needsSecond ? (
          <Notice tone="warning">
            Super-admin, export and high-value finance permissions need a second
            approver.
          </Notice>
        ) : null}
      </ConfirmDialog>
    </Card>
  );
}
