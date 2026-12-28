"use client";
import { ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar, Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, PageHeader, StatCard, StatGrid } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { DataState } from "@/components/ui/states";
import { isLive } from "@/config/env";
import { visaCategoryIds, visaLabels, visaTags } from "@/config/visa";
import type { VisaCategoryId } from "@/data/types";
import { useAccess, useStaff } from "@/features/shared/lookups";
import { cn, formatDate, formatDateTime } from "@/lib/format";
import { DocumentProgress } from "./case-documents";
import { AddClientDialog } from "./client-dialogs";
import {
  type ClientView,
  DEADLINE_DAYS,
  daysUntil,
  useClientViews,
} from "./model";

export function VisaTag({ category }: { category: VisaCategoryId }) {
  return <Badge tone="info">{visaTags[category]}</Badge>;
}

const isUrgent = (v: ClientView) => v.alerts.some((a) => a.urgent);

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
          {isUrgent(v) ? (
            <span className="mr-1.5 rounded-[3px] bg-red px-1.5 text-[0.8125rem] font-bold text-on-brand">
              Urgent
            </span>
          ) : null}
          {v.client.fullName}
        </>
      ),
    },
    {
      id: "visa",
      header: "Visa category",
      value: (v) => v.cases.map((c) => visaLabels[c.category]).join(", "),
      cell: (v) => (
        <span className="flex gap-1">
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
          <span>
            {v.open[0]?.stage}
            {v.open.length > 1 ? ` (+${v.open.length - 1} more)` : ""}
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
                className="app-chrome no-scrollbar -mx-3.5 flex gap-1.5 overflow-x-auto px-3.5 md:mx-0 md:flex-wrap md:px-0"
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
                    className={cn(
                      "min-h-10 shrink-0 cursor-pointer rounded-control px-3 text-[0.875rem] font-semibold pointer-coarse:min-h-11",
                      category === id
                        ? "bg-brand text-on-brand"
                        : "bg-surface shadow-card hover:bg-pale",
                    )}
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

/**
 * One line per client: the single most pressing thing in full, the rest in quiet
 * text under it, so a counsellor can read straight down and know what to do.
 */
function AttentionGroup({
  title,
  urgent,
  total,
  list,
}: {
  title: string;
  urgent?: boolean;
  total: number;
  list: ClientView[];
}) {
  if (!list.length) return null;
  return (
    <div className="mb-3">
      <h3
        className={cn(
          "mb-1 text-[0.8125rem] font-bold uppercase tracking-wide",
          urgent ? "text-danger" : "text-warning",
        )}
      >
        {title} ·{" "}
        {total > list.length ? `${list.length} of ${total}` : total}
      </h3>
      <ul className="space-y-2">
        {list.map((v) => {
          const main = v.alerts.find((x) => x.urgent) ?? v.alerts[0];
          const rest = v.alerts.filter((x) => x !== main);
          return (
            <li key={v.client.id}>
              <Link
                href={`/clients/${v.client.id}`}
                className={cn(
                  "grid grid-cols-[auto_1fr_auto] items-center gap-x-3 rounded-control px-3 py-2.5 md:grid-cols-[auto_14rem_1fr_auto]",
                  urgent
                    ? "bg-danger-bg hover:brightness-95"
                    : "bg-warning-bg hover:brightness-95",
                )}
              >
                <Avatar name={v.client.fullName} />
                <span className="truncate font-semibold text-navy">
                  {v.client.fullName}
                </span>
                <span className="min-w-0 max-md:col-span-2 max-md:col-start-2 max-md:row-start-2">
                  <span
                    className={cn(
                      "block font-bold",
                      urgent ? "text-danger" : "text-warning",
                    )}
                  >
                    {main?.text}
                  </span>
                  {rest.length ? (
                    <span className="block text-[0.8125rem] text-ink-2">
                      Also: {rest.map((x) => x.text).join(" · ")}
                    </span>
                  ) : null}
                </span>
                <ChevronRight
                  className="size-5 text-ink-2 max-md:col-start-3 max-md:row-start-1"
                  aria-hidden
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The soonest appointment among the clients listed above. */
function NextAppointment({ list }: { list: ClientView[] }) {
  const next = list
    .flatMap((v) => (v.appointment ? [{ v, a: v.appointment }] : []))
    .sort((x, y) => x.a.start.localeCompare(y.a.start))[0];
  return next ? (
    <p className="mt-2 text-[0.875rem] text-ink-2">
      Next appointment among these: {next.v.client.fullName},{" "}
      {formatDateTime(next.a.start)}.
    </p>
  ) : null;
}
