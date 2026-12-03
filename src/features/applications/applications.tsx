"use client";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader, Segmented } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { FormDialog } from "@/components/ui/form";
import { Menu } from "@/components/ui/overlay";
import { DataState } from "@/components/ui/states";
import { withToast } from "@/components/ui/toast";
import { caseStages, destinations } from "@/config/lists";
import { useList, useSave } from "@/data";
import { useCurrentUserId, usePreferences } from "@/data/preferences";
import type { Lead, ServiceCase } from "@/data/types";
import {
  leadName,
  leadOptions,
  useScopedLeads,
  useStaff,
} from "@/features/shared/lookups";

export const progressOf = (c: ServiceCase) => ({
  done: c.milestones.filter((m) => m.done).length,
  total: c.milestones.length,
});

export function Progress({ item }: { item: ServiceCase }) {
  const { done, total } = progressOf(item);
  return (
    <span className="flex min-w-32 items-center gap-2 text-xs">
      <span
        role="progressbar"
        aria-valuenow={done}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-label="Milestones complete"
        className="flex flex-1 gap-0.5"
      >
        {item.milestones.map((m) => (
          <span
            key={m.label}
            className={m.done ? "h-2 flex-1 bg-navy" : "h-2 flex-1 bg-line-2"}
          />
        ))}
      </span>
      {done}/{total}
    </span>
  );
}

function NewCase({ onClose }: { onClose: () => void }) {
  const leads = useScopedLeads();
  const save = useSave("cases");
  const { counsellors } = useStaff();
  return (
    <FormDialog
      open
      onClose={onClose}
      title="New application or service case"
      submitLabel="Create case"
      fields={[
        {
          name: "leadId",
          label: "Client",
          type: "select",
          options: leadOptions(leads.data),
        },
        {
          name: "serviceType",
          label: "Service type",
          type: "select",
          options: ["Student application", "Work visa case"],
        },
        {
          name: "country",
          label: "Country",
          type: "combobox",
          options: destinations,
        },
        { name: "university", label: "University", optional: true },
        { name: "programme", label: "Programme or job", optional: true },
        {
          name: "ownerId",
          label: "Assigned counsellor",
          type: "select",
          options: counsellors,
        },
        {
          name: "scope",
          label: "Agreed scope",
          type: "textarea",
          optional: true,
        },
      ]}
      onSubmit={async (v) => {
        await withToast(
          save.mutateAsync({
            create: {
              leadId: String(v.leadId),
              serviceType: String(v.serviceType),
              country: String(v.country),
              university: String(v.university) || undefined,
              programme: String(v.programme) || undefined,
              ownerId: String(v.ownerId),
              scope: String(v.scope) || undefined,
              stage: "Preparing",
              createdAt: new Date().toISOString(),
              milestones: [
                "Profile review",
                "Document collection",
                "Submission",
                "Decision received",
              ].map((label) => ({ label, done: false })),
              checklist: [
                "Academic certificate",
                "Transcript",
                "CV",
                "English test result",
              ].map((label) => ({ label })),
            },
          }),
          "Case created",
        );
      }}
    />
  );
}

export function Applications() {
  const router = useRouter();
  const cases = useList("cases");
  const leads = useScopedLeads();
  const save = useSave("cases");
  const { nameOf } = useStaff();
  const { role } = usePreferences();
  const me = useCurrentUserId();
  const [view, setView] = useState<"table" | "board">("table");
  const [creating, setCreating] = useState(false);
  const move = (c: ServiceCase, stage: string) =>
    void withToast(
      save.mutateAsync({ id: c.id, patch: { stage } }),
      `Moved to ${stage}`,
    ).catch(() => {});

  const columns = (people: Lead[]): Column<ServiceCase>[] => [
    {
      id: "client",
      header: "Client",
      value: (c) => leadName(people, c.leadId),
    },
    { id: "type", header: "Type", value: (c) => c.serviceType, filter: true },
    { id: "country", header: "Country", value: (c) => c.country, filter: true },
    {
      id: "university",
      header: "University",
      value: (c) => c.university ?? "",
    },
    { id: "programme", header: "Programme", value: (c) => c.programme ?? "" },
    {
      id: "stage",
      header: "Stage",
      value: (c) => c.stage,
      cell: (c) => <StatusBadge status={c.stage} />,
      filter: true,
    },
    {
      id: "progress",
      header: "Progress",
      value: (c) => progressOf(c).done,
      cell: (c) => <Progress item={c} />,
    },
    {
      id: "owner",
      header: "Counsellor",
      value: (c) => nameOf(c.ownerId),
      filter: true,
    },
    { id: "id", header: "Case ID", value: (c) => c.id, hidden: true },
  ];

  return (
    <>
      <PageHeader
        title="Applications"
        subtitle="Student applications and work visa cases."
        actions={
          role === "finance" ? null : (
            <Button
              variant="primary"
              icon={Plus}
              onClick={() => setCreating(true)}
            >
              New case
            </Button>
          )
        }
      />
      <Segmented
        label="View"
        value={view}
        options={[
          ["table", "Table"],
          ["board", "Board"],
        ]}
        onChange={setView}
      />
      <DataState queries={[cases, leads]}>
        {(all, people) => {
          const rows =
            role === "counsellor" ? all.filter((c) => c.ownerId === me) : all;
          if (view === "table")
            return (
              <DataTable
                label="applications"
                rows={rows}
                columns={columns(people)}
                onOpen={(c) => router.push(`/applications/${c.id}`)}
              />
            );
          return (
            <div className="flex flex-col gap-3 sm:flex-row sm:snap-x sm:overflow-x-auto sm:pb-2">
              {caseStages.map((stage) => (
                <section
                  key={stage}
                  aria-label={stage}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    const c = rows.find(
                      (r) => r.id === e.dataTransfer.getData("text/plain"),
                    );
                    if (c && c.stage !== stage) move(c, stage);
                  }}
                  className="rounded-card border border-line bg-light sm:w-64 sm:shrink-0 sm:snap-start"
                >
                  <h2 className="flex justify-between rounded-t-card bg-info-bg px-3 py-2 text-[14px] font-bold">
                    {stage}
                    <span>{rows.filter((c) => c.stage === stage).length}</span>
                  </h2>
                  <ul className="min-h-16 space-y-2 p-2">
                    {rows
                      .filter((c) => c.stage === stage)
                      .map((c) => (
                        <li
                          key={c.id}
                          draggable
                          onDragStart={(e) =>
                            e.dataTransfer.setData("text/plain", c.id)
                          }
                          className="space-y-1 rounded-card bg-surface p-2.5 text-[13px] shadow-card"
                        >
                          <div className="flex justify-between gap-1">
                            <Link
                              href={`/applications/${c.id}`}
                              className="font-semibold text-navy hover:underline"
                            >
                              {leadName(people, c.leadId)}
                            </Link>
                            <Menu
                              label="Move case"
                              items={caseStages
                                .filter((s) => s !== stage)
                                .map((s) => ({
                                  label: `Move to ${s}`,
                                  onSelect: () => move(c, s),
                                }))}
                            />
                          </div>
                          <p className="text-xs text-ink-2">
                            {c.country} · {c.serviceType}
                          </p>
                          <Progress item={c} />
                        </li>
                      ))}
                  </ul>
                </section>
              ))}
            </div>
          );
        }}
      </DataState>
      {creating ? <NewCase onClose={() => setCreating(false)} /> : null}
    </>
  );
}
