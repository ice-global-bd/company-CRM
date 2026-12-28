"use client";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import {
  Card,
  Notice,
  PageHeader,
  Segmented,
  Tabs,
} from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Menu } from "@/components/ui/overlay";
import { DataState } from "@/components/ui/states";
import { useList } from "@/data";
import { useCurrentUserId, usePreferences } from "@/data/preferences";
import type { Lead, Task } from "@/data/types";
import { leadName, useScopedLeads, useStaff } from "@/features/shared/lookups";
import {
  cn,
  dayKey,
  formatDateTime,
  formatTime,
  relativeTime,
} from "@/lib/format";
import { MonthGrid, shiftMonth } from "./month-grid";
import { CompleteTaskDialog, TaskDialog } from "./task-dialogs";

export function taskStatus(t: Task) {
  if (t.state !== "Open") return t.state;
  const today = dayKey(new Date());
  const day = dayKey(t.dueAt);
  return day < today ? "Overdue" : day === today ? "Due today" : "Open";
}

function TaskTable({
  rows,
  leads,
  onComplete,
  onEdit,
}: {
  rows: Task[];
  leads: Lead[];
  onComplete: (t: Task) => void;
  onEdit: (t: Task) => void;
}) {
  const { nameOf } = useStaff();
  const columns: Column<Task>[] = [
    { id: "title", header: "Task", value: (t) => t.title },
    {
      id: "lead",
      header: "Lead",
      value: (t) => leadName(leads, t.leadId),
      cell: (t) =>
        t.leadId ? (
          <Link href={`/leads/${t.leadId}`} className="text-navy underline">
            {leadName(leads, t.leadId)}
          </Link>
        ) : (
          "—"
        ),
    },
    {
      id: "due",
      header: "Contact date and time",
      value: (t) => t.dueAt,
      cell: (t) => (
        <span className="whitespace-nowrap">
          {formatDateTime(t.dueAt)}
          <span className="block text-[0.8125rem] text-ink-2">
            {relativeTime(t.dueAt)}
          </span>
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      value: taskStatus,
      cell: (t) => <StatusBadge status={taskStatus(t)} />,
      filter: true,
    },
    {
      id: "contacted",
      header: "Contacted",
      value: (t) => (t.contacted ? "Yes" : "No"),
      cell: (t) => (
        <Badge tone={t.contacted ? "success" : "neutral"}>
          {t.contacted ? "Yes" : "No"}
        </Badge>
      ),
      filter: true,
    },
    { id: "method", header: "Method", value: (t) => t.method, filter: true },
    {
      id: "owner",
      header: "Assigned to",
      value: (t) => nameOf(t.ownerId),
      filter: true,
    },
    {
      id: "priority",
      header: "Priority",
      value: (t) => t.priority,
      cell: (t) => <StatusBadge status={t.priority} />,
    },
    { id: "outcome", header: "Result", value: (t) => t.outcome ?? "" },
    {
      id: "kind",
      header: "Kind",
      value: (t) => (t.kind === "follow_up" ? "Follow-up" : "Task"),
      hidden: true,
    },
    { id: "notes", header: "Notes", value: (t) => t.notes ?? "", hidden: true },
  ];
  return (
    <DataTable
      label="follow-ups"
      rows={[...rows].sort((a, b) => a.dueAt.localeCompare(b.dueAt))}
      columns={columns}
      empty="No tasks in this view."
      onOpen={onEdit}
      rowActions={(t) => (
        <span className="inline-flex items-center gap-1">
          <Button size="sm" onClick={() => onComplete(t)}>
            {t.state === "Done" ? "Result" : "Record result"}
          </Button>
          <Menu
            label={`Actions for ${t.title}`}
            items={[
              { label: "Edit", onSelect: () => onEdit(t) },
              { label: "Record result", onSelect: () => onComplete(t) },
            ]}
          />
        </span>
      )}
    />
  );
}

export function Tasks() {
  const tasks = useList("tasks");
  const leads = useScopedLeads();
  const { role } = usePreferences();
  const me = useCurrentUserId();
  const [view, setView] = useState<"mine" | "all" | "calendar">(
    role === "counsellor" ? "mine" : "all",
  );
  const [month, setMonth] = useState(() => dayKey(new Date()).slice(0, 7));
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Task | undefined>();
  const [completing, setCompleting] = useState<Task | null>(null);

  return (
    <>
      <PageHeader
        title="Tasks & follow-up"
        subtitle="Who needs to be contacted, by whom, and when. Times are Asia/Dhaka."
        actions={
          <Button
            variant="primary"
            icon={Plus}
            onClick={() => setCreating(true)}
          >
            New follow-up
          </Button>
        }
      />
      <Segmented
        label="View"
        value={view}
        options={[
          ["mine", "My day"],
          ["all", "All"],
          ["calendar", "Calendar"],
        ]}
        onChange={setView}
      />
      <DataState queries={[tasks, leads]}>
        {(allTasks, people) => {
          const today = dayKey(new Date());
          let rows =
            role === "counsellor"
              ? allTasks.filter((t) => t.ownerId === me)
              : allTasks;
          if (view === "mine")
            rows = rows
              .filter(
                (t) =>
                  t.ownerId === me || (role !== "counsellor" && !t.ownerId),
              )
              .filter((t) => dayKey(t.dueAt) <= today || t.state === "Done");
          if (view === "calendar") {
            return (
              <Card
                title={new Intl.DateTimeFormat("en-GB", {
                  month: "long",
                  year: "numeric",
                }).format(new Date(`${month}-15`))}
                action={
                  <span className="flex gap-1">
                    <IconButton
                      label="Previous month"
                      icon={ChevronLeft}
                      onClick={() => setMonth(shiftMonth(month, -1))}
                    />
                    <IconButton
                      label="Next month"
                      icon={ChevronRight}
                      onClick={() => setMonth(shiftMonth(month, 1))}
                    />
                  </span>
                }
              >
                <MonthGrid
                  month={month}
                  render={(day) =>
                    rows
                      .filter((t) => dayKey(t.dueAt) === day)
                      .map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setCompleting(t)}
                          className={cn(
                            "block w-full cursor-pointer truncate rounded-control px-1.5 py-1 text-left text-[0.8125rem]",
                            taskStatus(t) === "Overdue"
                              ? "bg-danger-bg text-danger"
                              : t.state === "Done"
                                ? "bg-success-bg text-success"
                                : "bg-info-bg text-info",
                          )}
                        >
                          {formatTime(t.dueAt)} {t.title}
                        </button>
                      ))
                  }
                />
              </Card>
            );
          }
          const open = rows.filter((t) => t.state !== "Done");
          const sets: [string, string, Task[]][] = [
            ["pending", "Pending", open],
            [
              "today",
              "Due today",
              open.filter((t) => dayKey(t.dueAt) === today),
            ],
            ["overdue", "Overdue", open.filter((t) => dayKey(t.dueAt) < today)],
            ["unassigned", "Unassigned", open.filter((t) => !t.ownerId)],
            [
              "waiting",
              "Waiting for client",
              rows.filter((t) => t.state === "Waiting for client"),
            ],
            ["done", "Completed", rows.filter((t) => t.state === "Done")],
          ];
          return (
            <Tabs
              items={sets.map(([id, label, list]) => ({
                id,
                label: `${label} (${list.length})`,
                content: (
                  <TaskTable
                    rows={list}
                    leads={people}
                    onComplete={setCompleting}
                    onEdit={setEditing}
                  />
                ),
              }))}
            />
          );
        }}
      </DataState>
      <Notice>
        Contact status starts as “No”. Staff switch it to “Yes” after actually
        reaching the client. Follow-up timing templates are in Settings.
      </Notice>
      {creating ? <TaskDialog open onClose={() => setCreating(false)} /> : null}
      {editing ? (
        <TaskDialog open task={editing} onClose={() => setEditing(undefined)} />
      ) : null}
      <CompleteTaskDialog
        task={completing}
        onClose={() => setCompleting(null)}
      />
    </>
  );
}
