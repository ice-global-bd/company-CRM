"use client";
import { Plus, SlidersHorizontal } from "lucide-react";
import { useRef, useState } from "react";
import { ChannelLabel, ConsentBadge, StageBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  FilterSelect,
  PageHeader,
  Segmented,
  StatCard,
  StatGrid,
} from "@/components/ui/card";
import { ColumnResizer } from "@/components/ui/column-resizer";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Drawer, Menu } from "@/components/ui/overlay";
import { DataState, EmptyState } from "@/components/ui/states";
import {
  boardColumns,
  channelLabels,
  destinations,
  intakes,
  leadStages,
} from "@/config/lists";
import { useList } from "@/data";
import { setPreferences, usePreferences } from "@/data/preferences";
import type { Handoff, Lead, Task } from "@/data/types";
import {
  useAccess,
  useCanReveal,
  useScopedLeads,
  useStaff,
} from "@/features/shared/lookups";
import {
  cn,
  dayKey,
  formatDate,
  formatDateTime,
  maskPhone,
  relativeTime,
} from "@/lib/format";
import { LeadSummary } from "./lead-detail";
import { LeadDialog } from "./lead-dialog";
import { useStageChange } from "./use-stage-change";

type Filters = Record<
  "owner" | "destination" | "type" | "source" | "intake",
  string
>;
const noFilters: Filters = {
  owner: "",
  destination: "",
  type: "",
  source: "",
  intake: "",
};

const typeLabel = (l: Lead) =>
  l.type === "work" ? "Work" : l.type === "study" ? "Study" : "General";
const isOverdue = (tasks: Task[], leadId: string) => {
  const task = openTask(tasks, leadId);
  return !!task && dayKey(task.dueAt) < dayKey(new Date());
};
const openTask = (tasks: Task[], leadId: string) =>
  tasks
    .filter((t) => t.leadId === leadId && t.state !== "Done")
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))[0];

export function RevealPhone({ phone }: { phone?: string }) {
  const [shown, setShown] = useState(false);
  const allowed = useCanReveal();
  if (!phone) return <span className="text-ink-2">Not provided</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-2 whitespace-nowrap">
      {shown ? phone : maskPhone(phone)}
      {allowed ? (
        <button
          type="button"
          onClick={() => setShown(!shown)}
          className="cursor-pointer text-[0.8125rem] font-semibold text-navy underline"
        >
          {shown ? "Hide" : "Reveal"}
        </button>
      ) : null}
    </span>
  );
}

function BoardCard({
  lead,
  task,
  handoff,
  owner,
  occupation,
  onOpen,
  onMove,
  onDrag,
}: {
  lead: Lead;
  task?: Task;
  handoff?: Handoff;
  owner: string;
  occupation?: string;
  onOpen: () => void;
  onMove: (stage: string) => void;
  onDrag: (e: React.DragEvent) => void;
}) {
  const today = dayKey(new Date());
  const due = task
    ? dayKey(task.dueAt) < today
      ? "Overdue"
      : dayKey(task.dueAt) === today
        ? "Due today"
        : null
    : null;
  const flags: [string, string][] = [];
  if (handoff) flags.push(["Handoff waiting", "text-warning"]);
  if (lead.consent.status !== "Given")
    flags.push([
      `Consent ${lead.consent.status.toLowerCase()}`,
      lead.consent.status === "Withdrawn" ? "text-danger" : "text-warning",
    ]);
  if (["nurture", "lost", "won"].includes(lead.stageId))
    flags.push([
      leadStages.find((s) => s.id === lead.stageId)?.label ?? lead.stageId,
      "text-ink-2",
    ]);
  return (
    <li
      draggable
      onDragStart={onDrag}
      className={cn(
        "cursor-grab rounded-card py-2 pl-2.5 pr-1",
        due === "Overdue"
          ? "card-urgent"
          : "bg-surface shadow-card hover:shadow-raised",
      )}
    >
      <div className="flex items-start gap-1">
        <button
          type="button"
          onClick={onOpen}
          className="min-w-0 flex-1 cursor-pointer text-left"
        >
          <span className="block break-words text-[0.875rem] font-semibold leading-5">
            {lead.fullName}
          </span>
          <span className="block text-[0.875rem] leading-5 text-ink-2">
            {[lead.destination, lead.type === "work" ? occupation : lead.level]
              .filter(Boolean)
              .join(", ") || "Not sure"}
          </span>
          <span className="block text-[0.875rem] leading-5 text-ink-2">
            {lead.intake ? `${lead.intake} intake` : typeLabel(lead)}
          </span>
        </button>
        <Menu
          label={`Actions for ${lead.fullName}`}
          items={[
            { label: "Open", onSelect: onOpen },
            ...leadStages
              .filter((s) => s.id !== lead.stageId)
              .map((s) => ({
                label: `Move to ${s.label}`,
                onSelect: () => onMove(s.id),
              })),
          ]}
        />
      </div>
      <div className="mt-1.5 flex items-center gap-1.5 pr-2 text-[0.8125rem] text-ink-2">
        <ChannelLabel channel={lead.source} iconOnly />
        <span className="min-w-0 flex-1 truncate">{owner}</span>
        {lead.fromChatbot ? (
          <abbr
            title="From chatbot"
            className="font-semibold text-ai no-underline"
          >
            AI
          </abbr>
        ) : null}
        {due ? (
          <span
            className={cn(
              "shrink-0 font-semibold",
              due === "Overdue" ? "text-danger" : "text-warning",
            )}
          >
            {due}
          </span>
        ) : null}
      </div>
      {flags.length ? (
        <ul className="mt-0.5 flex flex-wrap gap-x-3 pr-2 text-[0.8125rem] font-medium">
          {flags.map(([text, color]) => (
            <li key={text} className={color}>
              {text}
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function Board({
  leads,
  tasks,
  handoffs,
  onOpen,
}: {
  leads: Lead[];
  tasks: Task[];
  handoffs: Handoff[];
  onOpen: (id: string) => void;
}) {
  const { move, dialog } = useStageChange();
  const { nameOf } = useStaff();
  const work = useList("workProfiles").data ?? [];
  const [over, setOver] = useState("");
  const [phoneColumn, setPhoneColumn] = useState("new");
  const { boardWidths } = usePreferences();
  const [dragging, setDragging] = useState<Record<string, number>>({});
  const commitWidth = (id: string, width?: number) => {
    const next = { ...boardWidths };
    if (width === undefined) delete next[id];
    else next[id] = width;
    setPreferences({ boardWidths: next });
    setDragging({});
  };
  const inColumn = (id: string) =>
    leads.filter(
      (l) => leadStages.find((s) => s.id === l.stageId)?.column === id,
    );
  const countIn = (id: string) => inColumn(id).length;
  const touch = useRef<{ x: number; y: number } | null>(null);
  /** On phones a sideways swipe moves to the neighbouring stage. */
  const swipeStage = (x: number, y: number) => {
    const start = touch.current;
    touch.current = null;
    if (!start || window.innerWidth >= 576) return;
    const dx = x - start.x;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(y - start.y) * 1.5) return;
    const index =
      boardColumns.findIndex((c) => c.id === phoneColumn) + (dx < 0 ? 1 : -1);
    const column = boardColumns[index];
    if (column) setPhoneColumn(column.id);
  };
  return (
    <>
      <div
        role="tablist"
        aria-label="Stage"
        className="app-chrome no-scrollbar -mx-3.5 flex gap-2 overflow-x-auto px-3.5 sm:hidden"
      >
        {boardColumns.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={phoneColumn === c.id}
            onClick={(e) => {
              setPhoneColumn(c.id);
              e.currentTarget.scrollIntoView({
                inline: "center",
                block: "nearest",
                behavior: "smooth",
              });
            }}
            className={cn(
              "min-h-11 shrink-0 cursor-pointer rounded-control px-3.5 text-[0.875rem] font-semibold",
              phoneColumn === c.id
                ? "bg-brand text-on-brand"
                : "bg-surface text-ink shadow-card",
            )}
          >
            {c.label} · {countIn(c.id)}
          </button>
        ))}
      </div>
      {Object.keys(boardWidths).length ? (
        <div className="flex justify-end max-md:hidden">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setPreferences({ boardWidths: {} })}
          >
            Reset column widths
          </Button>
        </div>
      ) : null}
      <div
        className="flex gap-3 overflow-x-auto pb-2 sm:max-lg:snap-x sm:max-lg:snap-proximity"
        onTouchStart={(e) => {
          const point = e.touches[0];
          touch.current = point ? { x: point.clientX, y: point.clientY } : null;
        }}
        onTouchEnd={(e) => {
          const point = e.changedTouches[0];
          if (point) swipeStage(point.clientX, point.clientY);
        }}
      >
        {boardColumns.map((column) => {
          // Overdue leads come first so they are seen without scrolling.
          const items = inColumn(column.id).sort(
            (a, b) =>
              Number(isOverdue(tasks, b.id)) - Number(isOverdue(tasks, a.id)),
          );
          const width = dragging[column.id] ?? boardWidths[column.id];
          return (
            <div
              key={column.id}
              style={
                width
                  ? ({ "--column": `${width}px` } as React.CSSProperties)
                  : undefined
              }
              className={cn(
                "relative flex min-w-0 shrink-0 snap-start flex-col",
                width
                  ? "sm:w-64 md:w-(--column)"
                  : "sm:w-64 md:w-60 2xl:w-auto 2xl:min-w-52 2xl:flex-1",
                column.id === phoneColumn ? "w-full" : "max-sm:hidden",
              )}
            >
              <section
                aria-label={column.label}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOver(column.id);
                }}
                onDragLeave={() => setOver("")}
                onDrop={(e) => {
                  e.preventDefault();
                  setOver("");
                  const lead = leads.find(
                    (l) => l.id === e.dataTransfer.getData("text/plain"),
                  );
                  if (
                    lead &&
                    leadStages.find((s) => s.id === lead.stageId)?.column !==
                      column.id
                  )
                    move(lead, column.dropStage);
                }}
                className={cn(
                  "min-w-0 flex-1 border-t-[3px] bg-neutral-bg/50",
                  over === column.id
                    ? "border-gold bg-pale"
                    : column.id === "closed"
                      ? "border-line-3"
                      : "border-navy",
                )}
              >
                <header className="flex items-baseline justify-between gap-2 px-2.5 py-2">
                  <h2 className="text-[0.875rem] font-semibold">
                    {column.label}
                  </h2>
                  <span className="text-[0.875rem] tabular-nums text-ink-2">
                    {items.length}
                  </span>
                </header>
                <ul className="min-h-40 space-y-1.5 px-1.5 pb-1.5">
                  {items.map((lead) => (
                    <BoardCard
                      key={lead.id}
                      lead={lead}
                      owner={nameOf(lead.ownerId)}
                      occupation={
                        work.find((p) => p.id === lead.id)?.occupation.value ??
                        undefined
                      }
                      task={openTask(tasks, lead.id)}
                      handoff={handoffs.find(
                        (h) => h.leadId === lead.id && h.status !== "Resolved",
                      )}
                      onOpen={() => onOpen(lead.id)}
                      onMove={(stage) => move(lead, stage)}
                      onDrag={(e) =>
                        e.dataTransfer.setData("text/plain", lead.id)
                      }
                    />
                  ))}
                  {!items.length ? (
                    <li className="py-6 text-center text-[0.8125rem] text-ink-2">
                      No leads
                    </li>
                  ) : null}
                </ul>
              </section>
              <ColumnResizer
                label={column.label}
                width={width}
                min={200}
                max={560}
                className="-right-2.5 w-4"
                onResize={(px) => setDragging({ [column.id]: px })}
                onCommit={(px) => commitWidth(column.id, px)}
              />
            </div>
          );
        })}
      </div>
      {dialog}
    </>
  );
}

export function LeadTable({
  leads,
  tasks,
  onOpen,
}: {
  leads: Lead[];
  tasks: Task[];
  onOpen: (id: string) => void;
}) {
  const { nameOf, counsellors } = useStaff();
  const { move, assign, dialog } = useStageChange();
  const columns: Column<Lead>[] = [
    {
      id: "name",
      header: "Name",
      value: (l) => l.fullName,
      // The label sits with the name so it shows in narrow tables and phone cards.
      cell: (l) => (
        <>
          {isOverdue(tasks, l.id) ? (
            <span className="mr-1.5 rounded-[3px] bg-red px-1.5 text-[0.8125rem] font-bold text-on-brand">
              Overdue
            </span>
          ) : null}
          {l.fullName}
        </>
      ),
    },
    { id: "id", header: "Lead ID", value: (l) => l.id },
    {
      id: "phone",
      header: "Phone",
      value: (l) => l.phone ?? "",
      cell: (l) => <RevealPhone phone={l.phone} />,
    },
    { id: "type", header: "Type", value: typeLabel },
    {
      id: "destination",
      header: "Destination",
      value: (l) => l.destination ?? "",
    },
    {
      id: "interest",
      header: "Subject or service",
      value: (l) => l.level ?? l.service ?? "",
      hidden: true,
    },
    {
      id: "intake",
      header: "Intake",
      value: (l) => l.intake ?? "",
      hidden: true,
    },
    {
      id: "stage",
      header: "Stage",
      value: (l) =>
        leadStages.find((s) => s.id === l.stageId)?.label ?? l.stageId,
      cell: (l) => <StageBadge stageId={l.stageId} />,
    },
    { id: "owner", header: "Owner", value: (l) => nameOf(l.ownerId) },
    {
      id: "source",
      header: "Source",
      value: (l) => channelLabels[l.source],
      cell: (l) => <ChannelLabel channel={l.source} />,
    },
    {
      id: "consent",
      header: "Consent",
      value: (l) => l.consent.status,
      cell: (l) => <ConsentBadge consent={l.consent} />,
    },
    {
      id: "task",
      header: "Next task",
      value: (l) => openTask(tasks, l.id)?.title ?? "",
    },
    {
      id: "created",
      header: "Created",
      value: (l) => l.createdAt,
      cell: (l) => formatDate(l.createdAt),
      hidden: true,
    },
    {
      id: "activity",
      header: "Last activity",
      value: (l) => l.lastActivityAt,
      cell: (l) => (
        <span title={formatDateTime(l.lastActivityAt)}>
          {relativeTime(l.lastActivityAt)}
        </span>
      ),
    },
  ];
  return (
    <>
      <DataTable
        label="leads"
        // Overdue leads are listed first until the user sorts by a column.
        rows={[...leads].sort(
          (a, b) =>
            Number(isOverdue(tasks, b.id)) - Number(isOverdue(tasks, a.id)),
        )}
        isUrgent={(l) => isOverdue(tasks, l.id)}
        columns={columns}
        onOpen={(l) => onOpen(l.id)}
        rowActions={(l) => (
          <Menu
            label={`Actions for ${l.fullName}`}
            items={[
              { label: "Open", onSelect: () => onOpen(l.id) },
              ...leadStages
                .filter((s) => s.id !== l.stageId)
                .map((s) => ({
                  label: `Move to ${s.label}`,
                  onSelect: () => move(l, s.id),
                })),
            ]}
          />
        )}
        bulkActions={(selected, clear) => (
          <Menu
            label="Assign selected"
            trigger={
              <Button size="sm" variant="secondary">
                Assign to…
              </Button>
            }
            items={counsellors.map(([id, name]) => ({
              label: name,
              onSelect: () => void assign(selected, id).then(clear),
            }))}
          />
        )}
      />
      {dialog}
    </>
  );
}

export function LeadWorkspace() {
  const leads = useScopedLeads();
  const tasks = useList("tasks");
  const handoffs = useList("handoffs");
  const appointments = useList("appointments");
  const { counsellors } = useStaff();
  const access = useAccess("leads");
  const [view, setView] = useState<"board" | "table">("board");
  const [filters, setFilters] = useState<Filters>(noFilters);
  const [search, setSearch] = useState("");
  const [moreFilters, setMoreFilters] = useState(false);
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState("");
  const canAdd = access !== "none";
  const today = dayKey(new Date());
  // Converted people live under Clients.
  const all = (leads.data ?? []).filter((l) => !l.clientId);
  const some = (n: number) => (all.length ? n : undefined);
  const set = (key: keyof Filters) => (v: string) =>
    setFilters((f) => ({ ...f, [key]: v }));
  const selected = all.find((l) => l.id === openId);
  // Owner stays in view; the other filters wait behind a button unless in use.
  const extra = [
    filters.destination,
    filters.type,
    filters.source,
    filters.intake,
  ].filter(Boolean).length;
  const showExtra = moreFilters || extra > 0;

  return (
    <>
      <PageHeader
        title="Lead workspace"
        subtitle="Enquiries that have not become clients yet"
        actions={
          canAdd ? (
            <Button
              variant="primary"
              size="lg"
              icon={Plus}
              onClick={() => setAdding(true)}
            >
              Add new lead
            </Button>
          ) : null
        }
      />
      <StatGrid>
        <StatCard
          label="New leads"
          value={some(all.filter((l) => l.stageId === "new").length)}
        />
        <StatCard
          tone="warning"
          label="Follow-ups due"
          href="/tasks"
          value={some(
            (tasks.data ?? []).filter(
              (t) =>
                t.state !== "Done" &&
                dayKey(t.dueAt) <= today &&
                all.some((l) => l.id === t.leadId),
            ).length,
          )}
        />
        <StatCard
          label="Consultations today"
          href="/appointments"
          value={some(
            (appointments.data ?? []).filter(
              (a) => dayKey(a.start) === today && a.status !== "Cancelled",
            ).length,
          )}
        />
        <StatCard
          tone="danger"
          label="Unassigned"
          value={some(all.filter((l) => !l.ownerId).length)}
        />
      </StatGrid>
      <div className="swipe-row flex flex-wrap items-center gap-2">
        <Segmented
          label="View"
          value={view}
          options={[
            ["board", "Board"],
            ["table", "Table"],
          ]}
          onChange={setView}
        />
        {view === "board" ? (
          <input
            type="search"
            aria-label="Search the board"
            placeholder="Search name or ID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="control !min-h-9 !w-56 max-w-full"
          />
        ) : null}
        <FilterSelect
          label="Owner"
          value={filters.owner}
          options={[...counsellors, ["none", "Unassigned"]]}
          onChange={set("owner")}
        />
        {extra ? null : (
          <Button
            variant="ghost"
            size="sm"
            icon={SlidersHorizontal}
            aria-expanded={showExtra}
            onClick={() => setMoreFilters(!showExtra)}
          >
            {showExtra ? "Fewer filters" : "More filters"}
          </Button>
        )}
        {showExtra ? (
          <>
            <FilterSelect
              label="Destination"
              value={filters.destination}
              options={destinations}
              onChange={set("destination")}
            />
            <FilterSelect
              label="Type"
              value={filters.type}
              options={[
                ["study", "Study"],
                ["work", "Work"],
                ["general", "General"],
              ]}
              onChange={set("type")}
            />
            <FilterSelect
              label="Source"
              value={filters.source}
              options={Object.entries(channelLabels)}
              onChange={set("source")}
            />
            <FilterSelect
              label="Intake"
              value={filters.intake}
              options={intakes}
              onChange={set("intake")}
            />
          </>
        ) : null}
        {Object.values(filters).some(Boolean) ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setFilters(noFilters)}
          >
            Clear filters
          </Button>
        ) : null}
      </div>
      <DataState queries={[leads, tasks, handoffs]}>
        {(everyone, taskRows, handoffRows) => {
          const rows = everyone.filter((l) => !l.clientId);
          const term = view === "board" ? search.trim().toLowerCase() : "";
          const filtered = rows.filter(
            (l) =>
              `${l.fullName} ${l.id}`.toLowerCase().includes(term) &&
              (!filters.owner ||
                (filters.owner === "none"
                  ? !l.ownerId
                  : l.ownerId === filters.owner)) &&
              (!filters.destination || l.destination === filters.destination) &&
              (!filters.type || l.type === filters.type) &&
              (!filters.source || l.source === filters.source) &&
              (!filters.intake || l.intake === filters.intake),
          );
          if (!rows.length)
            return (
              <EmptyState
                title="No leads yet"
                text="New enquiries will appear here."
              />
            );
          return view === "board" ? (
            <Board
              leads={filtered}
              tasks={taskRows}
              handoffs={handoffRows}
              onOpen={setOpenId}
            />
          ) : (
            <LeadTable leads={filtered} tasks={taskRows} onOpen={setOpenId} />
          );
        }}
      </DataState>
      <Drawer
        open={!!selected}
        onClose={() => setOpenId("")}
        title={selected?.fullName ?? "Lead"}
        description={
          selected
            ? [selected.destination, selected.level, selected.intake]
                .filter(Boolean)
                .join(", ")
            : undefined
        }
      >
        {selected ? <LeadSummary lead={selected} compact /> : null}
      </Drawer>
      {adding ? <LeadDialog open onClose={() => setAdding(false)} /> : null}
    </>
  );
}
