"use client";
import { useState } from "react";
import { Notice } from "@/components/ui/card";
import { FormDialog, type FormValues } from "@/components/ui/form";
import { withToast } from "@/components/ui/toast";
import { contactMethods, contactOutcomes } from "@/config/lists";
import { useSave } from "@/data";
import { useCurrentUserId } from "@/data/preferences";
import type { Task } from "@/data/types";
import {
  leadOptions,
  useScopedLeads,
  useStaff,
} from "@/features/shared/lookups";
import { fromDhakaInput, toDhakaInput } from "@/lib/format";

export function TaskDialog({
  open,
  onClose,
  task,
  leadId,
  defaults,
}: {
  open: boolean;
  onClose: () => void;
  task?: Task;
  leadId?: string;
  defaults?: Partial<Task>;
}) {
  const leads = useScopedLeads();
  const { everyone } = useStaff();
  const me = useCurrentUserId();
  const save = useSave("tasks");
  const initial: FormValues = {
    title: task?.title ?? defaults?.title ?? "",
    kind: task?.kind ?? "follow_up",
    leadId: task?.leadId ?? leadId ?? defaults?.leadId ?? "",
    dueAt: task ? toDhakaInput(task.dueAt) : "",
    ownerId: task?.ownerId ?? defaults?.ownerId ?? me,
    priority: task?.priority ?? "Normal",
    method: task?.method ?? defaults?.method ?? "Phone",
    reminder: task?.reminder ?? "1 hour before",
    repeat: task?.repeat ?? "Does not repeat",
    escalation: task?.escalation ?? "",
    notes: task?.notes ?? "",
  };
  return (
    <FormDialog
      key={`${task?.id}-${leadId}-${defaults?.leadId}`}
      open={open}
      onClose={onClose}
      title={task ? "Edit task" : "New task or follow-up"}
      submitLabel={task ? "Save changes" : "Create task"}
      initial={initial}
      fields={[
        { name: "title", label: "Title" },
        {
          name: "kind",
          label: "Kind",
          type: "select",
          options: [
            ["follow_up", "Follow-up"],
            ["task", "Task"],
          ],
        },
        {
          name: "leadId",
          label: "Related lead or case",
          type: "select",
          options: leadOptions(leads.data),
          optional: true,
        },
        { name: "dueAt", label: "Contact date and time", type: "datetime" },
        {
          name: "ownerId",
          label: "Assigned staff member",
          type: "select",
          options: everyone,
          optional: true,
        },
        {
          name: "priority",
          label: "Priority",
          type: "select",
          options: ["Low", "Normal", "High"],
        },
        {
          name: "method",
          label: "Contact method",
          type: "select",
          options: contactMethods,
        },
        {
          name: "reminder",
          label: "Reminder",
          type: "select",
          options: ["None", "1 hour before", "24 hours before"],
        },
        {
          name: "repeat",
          label: "Repeat",
          type: "select",
          options: ["Does not repeat", "Daily", "Weekly"],
        },
        {
          name: "escalation",
          label: "Escalation",
          optional: true,
          helper: "Who to tell if this is missed",
        },
        { name: "notes", label: "Notes", type: "textarea", optional: true },
      ]}
      onSubmit={async (v) => {
        const patch = {
          title: String(v.title),
          kind: v.kind as Task["kind"],
          leadId: String(v.leadId) || undefined,
          dueAt: fromDhakaInput(String(v.dueAt)),
          ownerId: String(v.ownerId) || undefined,
          priority: v.priority as Task["priority"],
          method: String(v.method),
          reminder: String(v.reminder),
          repeat: String(v.repeat),
          escalation: String(v.escalation) || undefined,
          notes: String(v.notes) || undefined,
        };
        await withToast(
          save.mutateAsync(
            task
              ? { id: task.id, patch }
              : { create: { ...patch, state: "Open", contacted: false } },
          ),
          task ? "Task updated" : "Task created",
        );
      }}
    />
  );
}

/** Completing asks for an outcome and offers the next follow-up. "Contacted" is set by staff, never assumed. */
export function CompleteTaskDialog({
  task,
  onClose,
}: {
  task: Task | null;
  onClose: () => void;
}) {
  const save = useSave("tasks");
  const [next, setNext] = useState<Partial<Task> | null>(null);
  return (
    <>
      {task ? (
        <FormDialog
          key={task.id}
          open
          onClose={onClose}
          title="Record follow-up result"
          description={task.title}
          submitLabel="Save result"
          initial={{
            contacted: task.contacted,
            outcome: task.outcome ?? "",
            notes: task.notes ?? "",
            state: "Done",
          }}
          fields={[
            {
              name: "contacted",
              label: "Successfully contacted the client (No / Yes)",
              type: "switch",
              full: true,
            },
            {
              name: "outcome",
              label: "Contact result",
              type: "select",
              options: contactOutcomes,
            },
            {
              name: "state",
              label: "Task status",
              type: "select",
              options: ["Done", "Waiting for client", "Open"],
            },
            { name: "notes", label: "Notes", type: "textarea", optional: true },
            {
              name: "nextAt",
              label: "Next follow-up date",
              type: "datetime",
              optional: true,
              helper: "Fill in to create the next follow-up",
            },
          ]}
          validate={(v): Record<string, string> =>
            v.outcome === "Successfully contacted" && !v.contacted
              ? { outcome: "Switch contacted to Yes, or choose another result" }
              : {}
          }
          aside={() => (
            <Notice>
              Follow-ups stop when the person opts out, books, or is out of
              scope.
            </Notice>
          )}
          onSubmit={async (v) => {
            const done = v.state === "Done";
            await withToast(
              save.mutateAsync({
                id: task.id,
                patch: {
                  contacted: v.contacted === true,
                  outcome: String(v.outcome),
                  notes: String(v.notes) || undefined,
                  state: v.state as Task["state"],
                  completedAt: done ? new Date().toISOString() : undefined,
                },
              }),
              done ? "Done. Nice work!" : "Result recorded",
            );
            if (v.nextAt) {
              await withToast(
                save.mutateAsync({
                  create: {
                    title: task.title,
                    kind: "follow_up",
                    leadId: task.leadId,
                    ownerId: task.ownerId,
                    priority: task.priority,
                    method: task.method,
                    dueAt: fromDhakaInput(String(v.nextAt)),
                    state: "Open",
                    contacted: false,
                  },
                }),
                "Next follow-up created",
              );
            } else if (done) {
              setNext({
                title: task.title,
                leadId: task.leadId,
                ownerId: task.ownerId,
                method: task.method,
              });
            }
          }}
        />
      ) : null}
      {next ? (
        <div className="fixed bottom-[calc(env(safe-area-inset-bottom)+150px)] right-3 z-30 max-w-sm rounded-card border border-line bg-surface p-4 shadow-overlay lg:bottom-4">
          <p className="font-bold">Create next follow-up?</p>
          <div className="mt-2 flex justify-end gap-3">
            <button
              type="button"
              className="cursor-pointer font-semibold text-ink-2"
              onClick={() => setNext(null)}
            >
              Not now
            </button>
            <CreateNext defaults={next} onDone={() => setNext(null)} />
          </div>
        </div>
      ) : null}
    </>
  );
}

function CreateNext({
  defaults,
  onDone,
}: {
  defaults: Partial<Task>;
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="cursor-pointer font-bold text-navy underline"
        onClick={() => setOpen(true)}
      >
        Create next follow-up
      </button>
      {open ? <TaskDialog open onClose={onDone} defaults={defaults} /> : null}
    </>
  );
}
