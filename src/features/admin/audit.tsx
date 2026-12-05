"use client";
import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { DetailList, Notice, PageHeader } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Drawer } from "@/components/ui/overlay";
import { DataState } from "@/components/ui/states";
import { isLive } from "@/config/env";
import { useList } from "@/data";
import type { AuditEvent } from "@/data/types";
import { formatDateTime } from "@/lib/format";

const masked = (e: AuditEvent, value: string) =>
  e.sensitive && value !== "—" ? "••••••" : value;
const objectName = (e: AuditEvent) =>
  e.sensitive ? e.object.replace(/^(.{2}).*(@.*)$/, "$1•••$2") : e.object;

/** Read-only. There are no edit or delete controls anywhere on this screen. */
export function AuditLog() {
  const audit = useList("audit");
  const [openId, setOpenId] = useState("");
  const columns: Column<AuditEvent>[] = [
    {
      id: "time",
      header: "Time",
      value: (e) => e.at,
      cell: (e) => formatDateTime(e.at),
    },
    { id: "actor", header: "Actor", value: (e) => e.actor, filter: true },
    { id: "action", header: "Action", value: (e) => e.action, filter: true },
    { id: "object", header: "Object", value: objectName },
    {
      id: "change",
      header: "Previous → new",
      value: (e) => `${masked(e, e.before)} → ${masked(e, e.after)}`,
    },
    { id: "reason", header: "Reason", value: (e) => e.reason ?? "" },
    {
      id: "source",
      header: "Source",
      value: (e) => e.source,
      cell: (e) => <Badge>{e.source}</Badge>,
      filter: true,
    },
  ];
  return (
    <>
      <PageHeader
        title="Audit log"
        subtitle={
          isLive
            ? "Read-only record of actions."
            : "Read-only record of actions. Demo entries."
        }
      />
      <Notice icon={ShieldCheck}>
        Changes recorded with user, time and action. Entries cannot be edited or
        deleted.
      </Notice>
      <DataState queries={[audit]}>
        {(rows) => {
          const sorted = [...rows].sort((a, b) => b.at.localeCompare(a.at));
          const e = rows.find((r) => r.id === openId);
          return (
            <>
              <DataTable
                label="audit events"
                rows={sorted}
                columns={columns}
                onOpen={(r) => setOpenId(r.id)}
              />
              {e ? (
                <Drawer
                  open
                  onClose={() => setOpenId("")}
                  title={e.action}
                  description={formatDateTime(e.at)}
                >
                  <DetailList
                    columns={1}
                    items={[
                      ["Actor", e.actor],
                      ["Object", objectName(e)],
                      ["Previous", masked(e, e.before)],
                      ["New", masked(e, e.after)],
                      ["Reason", e.reason ?? "—"],
                      ["Source", e.source],
                    ]}
                  />
                </Drawer>
              ) : null}
            </>
          );
        }}
      </DataState>
    </>
  );
}
