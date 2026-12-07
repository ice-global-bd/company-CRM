"use client";
import Link from "next/link";
import { useState } from "react";
import { ChannelLabel, StatusBadge } from "@/components/ui/badge";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, DetailList, PageHeader } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Drawer } from "@/components/ui/overlay";
import { DataState } from "@/components/ui/states";
import { withToast } from "@/components/ui/toast";
import { channelLabels, handoffReasons } from "@/config/lists";
import { useList, useSave } from "@/data";
import { useCurrentUserId } from "@/data/preferences";
import type { Handoff } from "@/data/types";
import { AppointmentDialog } from "@/features/appointments/appointment-dialog";
import { useStaff } from "@/features/shared/lookups";
import { TaskDialog } from "@/features/tasks/task-dialogs";
import { cn, relativeTime } from "@/lib/format";

const waiting = (h: Handoff) =>
  h.status === "Resolved" ? "—" : relativeTime(h.createdAt);
const rank = { Sensitive: 0, High: 1, Normal: 2 };

export function Handoffs() {
  const handoffs = useList("handoffs");
  const messages = useList("messages");
  const save = useSave("handoffs");
  const me = useCurrentUserId();
  const { nameOf, counsellors } = useStaff();
  const [openId, setOpenId] = useState("");
  const [dialog, setDialog] = useState<"task" | "book" | null>(null);
  const update = (h: Handoff, patch: Partial<Handoff>, message: string) =>
    void withToast(save.mutateAsync({ id: h.id, patch }), message).catch(
      () => {},
    );

  const columns: Column<Handoff>[] = [
    {
      id: "person",
      header: "Person",
      value: (h) => h.person,
      cell: (h) => (
        <span
          className={cn(
            "inline-block",
            h.priority === "Sensitive" && "border-l-4 border-red pl-2",
          )}
        >
          {h.person}
        </span>
      ),
    },
    {
      id: "received",
      header: "Received",
      value: (h) => h.createdAt,
      cell: (h) => relativeTime(h.createdAt),
    },
    {
      id: "channel",
      header: "Channel",
      value: (h) => channelLabels[h.channel],
      cell: (h) => <ChannelLabel channel={h.channel} />,
      filter: true,
    },
    {
      id: "reason",
      header: "Reason",
      value: (h) => h.reason,
      cell: (h) => <strong>{h.reason}</strong>,
      filter: true,
    },
    {
      id: "priority",
      header: "Priority",
      value: (h) => h.priority,
      cell: (h) => <StatusBadge status={h.priority} />,
      filter: true,
    },
    {
      id: "status",
      header: "Status",
      value: (h) => h.status,
      cell: (h) => <StatusBadge status={h.status} />,
      filter: true,
    },
    {
      id: "assignee",
      header: "Assigned to",
      value: (h) => nameOf(h.assigneeId),
    },
    { id: "waiting", header: "Waiting", value: waiting },
    { id: "type", header: "Enquiry type", value: (h) => h.type },
    {
      id: "destination",
      header: "Destination",
      value: (h) => h.destination ?? "",
    },
  ];

  return (
    <>
      <PageHeader
        title="Handoffs"
        subtitle={`People waiting for a human. Sensitive and complaint items stay at the top. Reasons: ${handoffReasons.length} configured.`}
      />
      <DataState queries={[handoffs, messages]}>
        {(rows, msgs) => {
          const sorted = [...rows].sort(
            (a, b) =>
              Number(a.status === "Resolved") -
                Number(b.status === "Resolved") ||
              rank[a.priority] - rank[b.priority] ||
              a.createdAt.localeCompare(b.createdAt),
          );
          const h = rows.find((r) => r.id === openId);
          return (
            <>
              <DataTable
                label="handoffs"
                rows={sorted}
                columns={columns}
                onOpen={(r) => setOpenId(r.id)}
                empty="No handoffs waiting."
              />
              {h ? (
                <Drawer
                  open
                  onClose={() => setOpenId("")}
                  title={h.person}
                  description={`${h.reason} · waiting ${waiting(h)}`}
                >
                  <div className="space-y-4">
                    <p className="flex flex-wrap gap-2">
                      <StatusBadge status={h.status} />
                      <StatusBadge status={h.priority} />
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        disabled={h.status !== "New"}
                        onClick={() =>
                          update(
                            h,
                            { status: "Claimed", assigneeId: me },
                            "Claimed",
                          )
                        }
                      >
                        Claim
                      </Button>
                      <LinkButton href="/inbox">Reply</LinkButton>
                      <Button onClick={() => setDialog("task")}>
                        Create task
                      </Button>
                      <Button onClick={() => setDialog("book")}>
                        Book consultation
                      </Button>
                      <Button
                        disabled={h.status === "Resolved"}
                        onClick={() =>
                          update(h, { status: "Contacted" }, "Marked contacted")
                        }
                      >
                        Mark contacted
                      </Button>
                      <Button
                        variant="ghost"
                        disabled={h.status === "Resolved"}
                        onClick={() =>
                          update(h, { status: "Resolved" }, "Resolved")
                        }
                      >
                        Resolve
                      </Button>
                    </div>
                    <label className="block text-[0.8125rem] font-semibold">
                      Assign
                      <select
                        className="control mt-1"
                        value={h.assigneeId ?? ""}
                        onChange={(e) =>
                          update(
                            h,
                            { assigneeId: e.target.value || undefined },
                            "Assigned",
                          )
                        }
                      >
                        <option value="">Unassigned</option>
                        {counsellors.map(([id, name]) => (
                          <option key={id} value={id}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <Card title="Summary">
                      <p>{h.summary}</p>
                      <p className="mt-2 text-[0.8125rem]">
                        <b>Recommended next step:</b> {h.nextStep}
                      </p>
                      <p className="text-[0.8125rem]">
                        <b>Follow-up request:</b> Contact in the same channel.
                      </p>
                    </Card>
                    <Card title="Collected data">
                      <DetailList
                        columns={1}
                        items={[
                          ["Channel", channelLabels[h.channel]],
                          ["Enquiry type", h.type],
                          ["Destination", h.destination],
                          [
                            "Lead",
                            h.leadId ? (
                              <Link
                                key="l"
                                href={`/leads/${h.leadId}`}
                                className="text-navy underline"
                              >
                                {h.leadId}
                              </Link>
                            ) : (
                              "Not linked"
                            ),
                          ],
                        ]}
                      />
                    </Card>
                    <Card title="Transcript">
                      <ul className="space-y-1 text-[0.8125rem]">
                        {msgs
                          .filter(
                            (m) =>
                              m.conversationId === h.conversationId &&
                              m.author !== "note",
                          )
                          .sort((a, b) => a.at.localeCompare(b.at))
                          .map((m) => (
                            <li key={m.id}>
                              <b className="capitalize">
                                {m.author === "ai" ? "AI" : m.author}:
                              </b>{" "}
                              {m.text}
                            </li>
                          ))}
                      </ul>
                    </Card>
                  </div>
                  {dialog === "task" ? (
                    <TaskDialog
                      open
                      onClose={() => setDialog(null)}
                      leadId={h.leadId}
                    />
                  ) : null}
                  {dialog === "book" ? (
                    <AppointmentDialog
                      open
                      onClose={() => setDialog(null)}
                      leadId={h.leadId}
                    />
                  ) : null}
                </Drawer>
              ) : null}
            </>
          );
        }}
      </DataState>
    </>
  );
}
