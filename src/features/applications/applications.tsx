"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { FilterSelect, PageHeader, Segmented } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Menu } from "@/components/ui/overlay";
import { DataState } from "@/components/ui/states";
import { withToast } from "@/components/ui/toast";
import { visaCategoryIds, visaLabels } from "@/config/visa";
import { useList, useSave } from "@/data";
import type { ServiceCase, VisaCategoryId } from "@/data/types";
import { DocumentProgress } from "@/features/clients/case-documents";
import { VisaTag } from "@/features/clients/client-list";
import { checklist, summarise, useClientViews } from "@/features/clients/model";
import { useStaff } from "@/features/shared/lookups";
import { formatDate } from "@/lib/format";

type Row = ServiceCase & {
  client: string;
  approved: number;
  required: number;
  next?: string;
};

/** Every visa application across clients. Stages differ by category, so the board shows one category at a time. */
export function Applications() {
  const router = useRouter();
  const views = useClientViews();
  const documents = useList("documents");
  const save = useSave("cases");
  const { nameOf } = useStaff();
  const [view, setView] = useState<"table" | "board">("table");
  const [category, setCategory] = useState<VisaCategoryId | "">("");
  const boardCategory = category || "student";
  const href = (c: ServiceCase) => `/clients/${c.clientId}?case=${c.id}`;
  const move = (c: ServiceCase, stage: string) =>
    void withToast(
      save.mutateAsync({
        id: c.id,
        patch: {
          stage,
          history: [
            ...c.history,
            {
              at: new Date().toISOString(),
              text: `Stage changed from ${c.stage} to ${stage}`,
              actor: "You",
            },
          ],
        },
      }),
      `Moved to ${stage}`,
    ).catch(() => {});

  const columns: Column<Row>[] = [
    { id: "client", header: "Client", value: (c) => c.client },
    {
      id: "category",
      header: "Visa category",
      value: (c) => visaLabels[c.category],
      cell: (c) => <VisaTag category={c.category} />,
      filter: true,
    },
    { id: "country", header: "Country", value: (c) => c.country, filter: true },
    { id: "stage", header: "Stage", value: (c) => c.stage },
    {
      id: "status",
      header: "Status",
      value: (c) => c.status,
      cell: (c) => <StatusBadge status={c.status} />,
      filter: true,
    },
    {
      id: "docs",
      header: "Documents approved",
      value: (c) => (c.required ? c.approved / c.required : 1),
      cell: (c) => (
        <DocumentProgress approved={c.approved} required={c.required} />
      ),
    },
    {
      id: "next",
      header: "Next deadline",
      value: (c) => c.next ?? "9",
      cell: (c) => (c.next ? formatDate(c.next) : "—"),
    },
    {
      id: "owner",
      header: "Counsellor",
      value: (c) => nameOf(c.ownerId),
      filter: true,
    },
    {
      id: "priority",
      header: "Priority",
      value: (c) => c.priority,
      cell: (c) => <StatusBadge status={c.priority} />,
      filter: true,
    },
    { id: "id", header: "Case reference", value: (c) => c.id, hidden: true },
  ];

  return (
    <>
      <PageHeader
        title="Visa cases"
        subtitle="All applications. A client with two applications appears twice, with one profile."
        actions={<LinkButton href="/clients">Clients</LinkButton>}
      />
      <div className="swipe-row flex flex-wrap items-center gap-2">
        <Segmented
          label="View"
          value={view}
          options={[
            ["table", "Table"],
            ["board", "Board"],
          ]}
          onChange={setView}
        />
        <FilterSelect
          label="Visa category"
          value={view === "board" ? boardCategory : category}
          options={visaCategoryIds.map((id): [string, string] => [
            id,
            visaLabels[id],
          ])}
          onChange={(v) => setCategory(v as VisaCategoryId | "")}
        />
      </div>
      <DataState queries={[views, documents]}>
        {(clients, docs) => {
          const rows: Row[] = clients.flatMap((v) =>
            v.cases.map((c) => {
              const s = summarise(checklist(c, views.types, docs));
              return {
                ...c,
                client: v.client.fullName,
                approved: s.approved,
                required: s.required,
                next: c.deadlines
                  .filter((d) => !d.done)
                  .sort((a, b) => a.date.localeCompare(b.date))[0]?.date,
              };
            }),
          );
          if (view === "table")
            return (
              <DataTable
                label="visa cases"
                rows={rows.filter((r) => !category || r.category === category)}
                columns={columns}
                onOpen={(c) => router.push(href(c))}
              />
            );
          const inView = rows.filter(
            (r) => r.category === boardCategory && r.status !== "Withdrawn",
          );
          const stages =
            views.types.find((t) => t.id === boardCategory)?.stages ?? [];
          return (
            <div className="flex flex-col gap-3 sm:flex-row sm:snap-x sm:overflow-x-auto sm:pb-2">
              {stages.map((stage) => {
                const here = inView.filter((c) => c.stage === stage);
                return (
                  <section
                    key={stage}
                    aria-label={stage}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      const c = inView.find(
                        (r) => r.id === e.dataTransfer.getData("text/plain"),
                      );
                      if (c && c.stage !== stage) move(c, stage);
                    }}
                    className="border-t-[3px] border-navy bg-neutral-bg/50 sm:w-60 sm:shrink-0 sm:snap-start"
                  >
                    <h2 className="flex justify-between gap-2 px-2.5 py-2 text-[0.875rem] font-semibold">
                      {stage}
                      <span className="font-normal text-ink-2">
                        {here.length}
                      </span>
                    </h2>
                    <ul className="min-h-16 space-y-1.5 px-1.5 pb-1.5">
                      {here.map((c) => (
                        <li
                          key={c.id}
                          draggable
                          onDragStart={(e) =>
                            e.dataTransfer.setData("text/plain", c.id)
                          }
                          className="space-y-1 rounded-card bg-surface p-2.5 text-[0.875rem] shadow-card"
                        >
                          <div className="flex justify-between gap-1">
                            <Link
                              href={href(c)}
                              className="font-semibold text-navy hover:underline"
                            >
                              {c.client}
                            </Link>
                            <Menu
                              label={`Move ${c.client}`}
                              items={stages
                                .filter((s) => s !== stage)
                                .map((s) => ({
                                  label: `Move to ${s}`,
                                  onSelect: () => move(c, s),
                                }))}
                            />
                          </div>
                          <p className="text-[0.8125rem] text-ink-2">
                            {c.country}, {nameOf(c.ownerId)}
                          </p>
                          <DocumentProgress
                            approved={c.approved}
                            required={c.required}
                          />
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          );
        }}
      </DataState>
    </>
  );
}
