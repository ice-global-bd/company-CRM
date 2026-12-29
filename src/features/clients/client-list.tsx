"use client";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, NameFlag, StageTag, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, PageHeader, StatCard, StatGrid } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { DataState } from "@/components/ui/states";
import { isLive } from "@/config/env";
import { visaCategoryIds, visaLabels, visaTags } from "@/config/visa";
import type { VisaCategoryId } from "@/data/types";
import { useAccess, useStaff } from "@/features/shared/lookups";
import { cn, formatDate, formatDateTime } from "@/lib/format";
import { AttentionGroup, isUrgent } from "./attention";
import { DocumentProgress } from "./case-documents";
import { AddClientDialog } from "./client-dialogs";
import {
  type ClientView,
  DEADLINE_DAYS,
  daysUntil,
  useClientViews,
} from "./model";

export function VisaTag({ category }: { category: VisaCategoryId }) {
  return (
    <Badge
      fill={{ background: "var(--brand-navy)", color: "var(--on-brand)" }}
    >
      {visaTags[category]}
    </Badge>
  );
}


export function ClientList() {
  const access = useAccess("clients");
  const router = useRouter();
  const views = useClientViews();
  const { nameOf } = useStaff();
  const [category, setCategory] = useState<VisaCategoryId | "">("");
  const [adding, setAdding] = useState(false);
  const all = views.data ?? [];
  const live = all.filter(
    (v) => v.client.status === "Active" || v.client.status === "On hold",
  );
  const some = (n: number) => (all.length ? n : undefined);

  const columns: Column<ClientView & { id: string }>[] = [
    {
      id: "name",
      header: "Client",
      value: (v) => v.client.fullName,
      cell: (v) => (
        <>
          {v.client.fullName}
          {isUrgent(v) ? <NameFlag>Urgent</NameFlag> : null}
        </>
      ),
    },
    {
      id: "visa",
      header: "Visa category",
      value: (v) => v.cases.map((c) => visaLabels[c.category]).join(", "),
      cell: (v) => (
        <span className="tag-stack">
          {v.cases.map((c) => (
            <VisaTag key={c.id} category={c.category} />
          ))}
        </span>
      ),
    },
    {
      id: "stage",
      header: "Current stage",
      value: (v) => v.open[0]?.stage ?? v.client.status,
      cell: (v) =>
        v.open.length ? (
          <span className="tag-stack">
            {v.open.map((c) => (
              <StageTag key={c.id} stage={c.stage} />
            ))}
          </span>
        ) : (
          <StatusBadge status={v.client.status} />
        ),
    },
    {
      id: "docs",
      header: "Documents approved",
      value: (v) =>
        v.documents.required ? v.documents.approved / v.documents.required : 1,
      cell: (v) => (
        <DocumentProgress
          approved={v.documents.approved}
          required={v.documents.required}
        />
      ),
    },
    {
      id: "outstanding",
      header: "Missing / to fix",
      value: (v) => v.documents.missing + v.documents.correction,
      cell: (v) => (
        <span
          className={
            v.documents.missing + v.documents.correction
              ? "font-semibold text-danger"
              : "text-ink-2"
          }
        >
          {v.documents.missing} / {v.documents.correction}
        </span>
      ),
    },
    {
      id: "next",
      header: "Next step",
      value: (v) => v.nextTask?.title ?? "",
      cell: (v) =>
        v.nextTask
          ? `${v.nextTask.title}, ${formatDate(v.nextTask.dueAt)}`
          : "No open task",
    },
    {
      id: "deadline",
      header: "Next deadline",
      value: (v) => v.nextDate?.date ?? "9",
      cell: (v) =>
        v.nextDate ? (
          <span
            className={cn(
              daysUntil(v.nextDate.date) < 0 && "font-semibold text-danger",
            )}
          >
            {formatDate(v.nextDate.date)}
          </span>
        ) : (
          "—"
        ),
    },
    {
      id: "counsellor",
      header: "Counsellor",
      value: (v) => nameOf(v.client.counsellorId),
      filter: true,
    },
    {
      id: "priority",
      header: "Priority",
      value: (v) => v.client.priority,
      cell: (v) => <StatusBadge status={v.client.priority} />,
      filter: true,
    },
    {
      id: "status",
      header: "Status",
      value: (v) => v.client.status,
      cell: (v) => <StatusBadge status={v.client.status} />,
      filter: true,
    },
    { id: "id", header: "Client ID", value: (v) => v.client.id, hidden: true },
  ];

  return (
    <>
      <PageHeader
        title="Clients"
        subtitle="People who are working with us. Enquiries that have not decided yet are under Leads."
        actions={
          // The server lets only owners and managers add a client directly.
          !isLive || access === "full" ? (
            <Button
              variant="primary"
              icon={Plus}
              onClick={() => setAdding(true)}
            >
              Add client
            </Button>
          ) : null
        }
      />
      <StatGrid>
        <StatCard label="Active clients" value={some(live.length)} />
        <StatCard
          label="Waiting for documents"
          value={some(
            live.filter((v) => v.documents.missing + v.documents.correction > 0)
              .length,
          )}
        />
        <StatCard
          label={`Deadlines within ${DEADLINE_DAYS} days`}
          value={some(
            live.filter(
              (v) => v.nextDate && daysUntil(v.nextDate.date) <= DEADLINE_DAYS,
            ).length,
          )}
        />
        <StatCard
          label="Need urgent attention"
          tone="danger"
          value={some(live.filter(isUrgent).length)}
        />
      </StatGrid>
      <DataState queries={[views]}>
        {(rows) => {
          const inCategory = (id: VisaCategoryId | "") =>
            rows.filter((v) => !id || v.cases.some((c) => c.category === id));
          const shown = [...inCategory(category)]
            .sort((a, b) => Number(isUrgent(b)) - Number(isUrgent(a)))
            .map((v) => ({ ...v, id: v.client.id }));
          const attention = shown.filter((v) => v.alerts.length).slice(0, 5);
          return (
            <>
              <div
                className="app-chrome pill-tabs quiet no-scrollbar"
                role="tablist"
                aria-label="Visa category"
              >
                {(["", ...visaCategoryIds] as const).map((id) => (
                  <button
                    key={id || "all"}
                    type="button"
                    role="tab"
                    aria-selected={category === id}
                    onClick={() => setCategory(id)}
                    className="pill-tab"
                  >
                    {id ? visaLabels[id] : "All categories"}{" "}
                    <span className="tabular-nums opacity-75">
                      {inCategory(id).length}
                    </span>
                  </button>
                ))}
              </div>
              {attention.length ? (
                <Card title="Needs attention">
                  <AttentionGroup
                    title="Act now"
                    urgent
                    total={shown.filter(isUrgent).length}
                    list={attention.filter(isUrgent)}
                  />
                  <AttentionGroup
                    title="Coming up"
                    total={
                      shown.filter((v) => v.alerts.length && !isUrgent(v)).length
                    }
                    list={attention.filter((v) => !isUrgent(v))}
                  />
                  <NextAppointment list={attention} />
                </Card>
              ) : null}
              <DataTable
                label="clients"
                rows={shown}
                columns={columns}
                onOpen={(v) => router.push(`/clients/${v.id}`)}
                isUrgent={isUrgent}
                empty="No clients in this category."
              />
            </>
          );
        }}
      </DataState>
      {adding ? <AddClientDialog onClose={() => setAdding(false)} /> : null}
    </>
  );
}

/** The soonest appointment among the clients listed above. */
function NextAppointment({ list }: { list: ClientView[] }) {
  const next = list
    .flatMap((v) => (v.appointment ? [{ v, a: v.appointment }] : []))
    .sort((x, y) => x.a.start.localeCompare(y.a.start))[0];
  return next ? (
    <p className="mt-2 text-xs text-ink-2">
      Next appointment among these: {next.v.client.fullName},{" "}
      {formatDateTime(next.a.start)}.
    </p>
  ) : null;
}
