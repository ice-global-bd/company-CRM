"use client";
import { useState } from "react";
import { FormDialog } from "@/components/ui/form";
import { toast, withToast } from "@/components/ui/toast";
import { leadStages, lostReasons } from "@/config/lists";
import { useSave } from "@/data";
import type { Lead } from "@/data/types";
import { ConvertDialog } from "@/features/clients/client-dialogs";

/** Stage and owner changes with an activity entry. Closing as lost requires a reason. */
export function useStageChange() {
  const save = useSave("leads");
  const log = useSave("activities");
  const [losing, setLosing] = useState<Lead | null>(null);
  const [converting, setConverting] = useState<Lead | null>(null);

  const apply = async (lead: Lead, stageId: string, lostReason?: string) => {
    const label = leadStages.find((s) => s.id === stageId)?.label ?? stageId;
    const now = new Date().toISOString();
    await withToast(
      save.mutateAsync({
        id: lead.id,
        patch: { stageId, lostReason, lastActivityAt: now },
      }),
      `Moved to ${label}`,
    );
    await log.mutateAsync({
      create: {
        leadId: lead.id,
        kind: "stage",
        text: `Moved to ${label}${lostReason ? `: ${lostReason}` : ""}`,
        actor: "You",
        at: now,
      },
    });
  };

  const move = (lead: Lead, stageId: string) => {
    if (stageId === "won") setConverting(lead);
    else if (stageId === "lost") setLosing(lead);
    else void apply(lead, stageId).catch(() => {});
  };

  const assign = async (leads: Lead[], ownerId: string) => {
    try {
      await Promise.all(
        leads.map((l) =>
          save.mutateAsync({
            id: l.id,
            patch: { ownerId: ownerId || undefined },
          }),
        ),
      );
      toast(
        `${leads.length === 1 ? "Owner updated" : `${leads.length} leads assigned`} (demo only)`,
      );
    } catch (error) {
      toast(
        error instanceof Error ? error.message : "Assignment failed.",
        true,
      );
    }
  };

  const dialog = converting ? (
    <ConvertDialog lead={converting} onClose={() => setConverting(null)} />
  ) : losing ? (
    <FormDialog
      open
      onClose={() => setLosing(null)}
      title="Close as lost"
      description={losing.fullName}
      submitLabel="Close lead"
      fields={[
        {
          name: "reason",
          label: "Reason",
          type: "select",
          options: lostReasons,
          full: true,
        },
        { name: "detail", label: "Detail", type: "textarea", optional: true },
      ]}
      onSubmit={(v) =>
        apply(losing, "lost", [v.reason, v.detail].filter(Boolean).join(" — "))
      }
    />
  ) : null;

  return { move, assign, dialog };
}
