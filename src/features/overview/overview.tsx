"use client";
import {
  ArrowDown,
  BarChart3,
  CalendarDays,
  CalendarX,
  CircleCheck,
  Clock,
  FileText,
  Hourglass,
  Minus,
  Plug,
  ShieldAlert,
  TrendingUp,
  UserPlus,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { ChannelLabel, StatusBadge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import {
  Card,
  FilterSelect,
  Notice,
  PageHeader,
  StatCard,
  StatGrid,
  Timeline,
} from "@/components/ui/card";
import { BarList, ColumnChart } from "@/components/ui/charts";
import { DataState } from "@/components/ui/states";
import {
  channelLabels,
  destinations,
  leadStages,
  roleLabels,
  services,
} from "@/config/lists";
import { useFinanceSummary, useList } from "@/data";
import { useCurrentUserId, usePreferences } from "@/data/preferences";
import type { Lead } from "@/data/types";
import { leadName, useScopedLeads, useStaff } from "@/features/shared/lookups";
import { dayKey, formatMoney, formatTime } from "@/lib/format";
import { PermissionSummary, TransactionsTable } from "./owner-panels";

const ranges = ["This month", "Last 30 days", "Last 7 days", "All time"];

function since(range: string) {
  const now = new Date();
  if (range === "All time") return 0;
  if (range === "This month")
    return new Date(`${dayKey(now).slice(0, 7)}-01T00:00:00+06:00`).getTime();
  return now.getTime() - (range === "Last 7 days" ? 7 : 30) * 86400000;
}

const countBy = (
  leads: Lead[],
  labels: [string, string][],
  key: (l: Lead) => string | undefined,
) =>
  labels.map(([id, label]) => ({
    label,
    value: leads.filter((l) => key(l) === id).length,
  }));

export function Overview() {
  const { role } = usePreferences();
  const me = useCurrentUserId();
  const [range, setRange] = useState("This month");
  const leads = useScopedLeads();
  const tasks = useList("tasks");
  const appointments = useList("appointments");
  const handoffs = useList("handoffs");
  const activities = useList("activities");
  const cases = useList("cases");
  const users = useList("users");
  const failures = useList("failures");
  const expenses = useList("expenses");
  const audit = useList("audit");
  const summary = useFinanceSummary(range);
  const { nameOf } = useStaff();

  const money = role === "owner" || role === "finance";
  const title = role === "owner" ? "Owner dashboard" : "Overview";

  return (
    <>
      <PageHeader
        eyebrow={roleLabels[role]}
        title={title}
        subtitle="Business activity at a glance. All figures come from demo records."
        actions={
          <FilterSelect
            label="Date range"
            value={range}
            options={ranges}
            onChange={(v) => setRange(v || "All time")}
          />
        }
      />
      <DataState
        queries={[
          leads,
          tasks,
          appointments,
          handoffs,
          activities,
          cases,
          users,
          failures,
          expenses,
          audit,
          summary,
        ]}
      >
        {(
          allLeads,
          allTasks,
          appts,
          hos,
          acts,
          caseRows,
          staff,
          fails,
          exps,
          auditRows,
          finance,
        ) => {
          const from = since(range);
          const today = dayKey(new Date());
          const inRange = (iso: string) => new Date(iso).getTime() >= from;
          const mine = role === "counsellor";
          const myTasks = allTasks.filter(
            (t) => t.state !== "Done" && (!mine || t.ownerId === me),
          );
          const overdue = myTasks.filter((t) => dayKey(t.dueAt) < today);
          const due = myTasks.filter((t) => dayKey(t.dueAt) <= today);
          const todays = appts
            .filter(
              (a) =>
                dayKey(a.start) === today &&
                a.status !== "Cancelled" &&
                (!mine || a.counsellorId === me),
            )
            .sort((a, b) => a.start.localeCompare(b.start));
          const upcoming = appts
            .filter(
              (a) =>
                dayKey(a.start) >= today &&
                ["Confirmed", "Requested", "Rescheduled"].includes(a.status) &&
                (!mine || a.counsellorId === me),
            )
            .sort((a, b) => a.start.localeCompare(b.start))
            .slice(0, 5);
          const fresh = allLeads.filter(
            (l) => l.stageId === "new" && inRange(l.createdAt),
          );
          const unassigned = allLeads.filter((l) => !l.ownerId);
          const won = allLeads.filter((l) => l.stageId === "won");
          const active = allLeads.filter(
            (l) => !["lost", "nurture"].includes(l.stageId),
          );
          const count = (n: number) =>
            allLeads.length || allTasks.length || appts.length ? n : undefined;
          const stat = (
            label: string,
            value: number | undefined,
            icon: typeof Users,
            href: string,
            definition?: string,
            tone: "info" | "warning" | "danger" | "success" = "info",
          ) => (
            <StatCard
              key={label}
              label={label}
              value={value}
              icon={icon}
              href={href}
              definition={definition}
              tone={tone}
              hint={range}
            />
          );

          const cards: Record<string, ReactNode[]> = {
            operations: [
              stat(
                "Total leads",
                count(allLeads.filter((l) => inRange(l.createdAt)).length),
                Users,
                "/leads",
              ),
              stat(
                "New leads",
                count(fresh.length),
                UserPlus,
                "/leads",
                "Unique enquiries after duplicate resolution, by source",
              ),
              stat(
                "Unassigned",
                count(unassigned.length),
                UserRound,
                "/leads",
                undefined,
                "warning",
              ),
              stat(
                "Pending follow-ups",
                count(due.length),
                Clock,
                "/tasks",
                "Open follow-ups due today or earlier",
                "warning",
              ),
              stat(
                "Follow-ups overdue",
                count(overdue.length),
                Hourglass,
                "/tasks",
                undefined,
                "danger",
              ),
              stat(
                "Appointments today",
                count(todays.length),
                CalendarDays,
                "/appointments",
              ),
              stat(
                "Active clients",
                count(active.length),
                TrendingUp,
                "/leads",
              ),
              stat(
                "Converted leads",
                count(won.length),
                CircleCheck,
                "/leads",
                "Leads in the Won stage; not an admission or visa result",
                "success",
              ),
            ],
            counsellor: [
              stat(
                "My new leads",
                count(
                  allLeads.filter(
                    (l) => l.ownerId === me && l.stageId === "new",
                  ).length,
                ),
                UserPlus,
                "/leads",
              ),
              stat(
                "My follow-ups due",
                count(due.length),
                Clock,
                "/tasks",
                undefined,
                "warning",
              ),
              stat(
                "My consultations today",
                count(todays.length),
                CalendarDays,
                "/appointments",
              ),
              stat(
                "Waiting for client",
                count(
                  myTasks.filter((t) => t.state === "Waiting for client")
                    .length,
                ),
                Hourglass,
                "/tasks",
              ),
            ],
            ops: [
              stat("New leads", count(fresh.length), UserPlus, "/leads"),
              stat(
                "Unassigned",
                count(unassigned.length),
                UserRound,
                "/leads",
                undefined,
                "warning",
              ),
              stat(
                "Overdue tasks",
                count(overdue.length),
                Clock,
                "/tasks",
                undefined,
                "danger",
              ),
              stat(
                "No-shows",
                count(appts.filter((a) => a.status === "No-show").length),
                CalendarX,
                "/appointments",
                undefined,
                "danger",
              ),
            ],
            marketing: [
              stat(
                "Leads from channels",
                count(allLeads.filter((l) => inRange(l.createdAt)).length),
                Users,
                "/reports/source-channel",
              ),
              stat(
                "Qualified enquiries",
                count(
                  allLeads.filter((l) =>
                    ["qualified", "booked", "proposal", "won"].includes(
                      l.stageId,
                    ),
                  ).length,
                ),
                CircleCheck,
                "/reports/lead-quality",
                "Leads meeting documented operational criteria; not an admission result",
                "success",
              ),
              <StatCard
                key="rate"
                label="Booking rate"
                icon={TrendingUp}
                hint="Needs a server-side calculation"
                definition="Booked ÷ qualified leads, with period stated"
              />,
            ],
            sysadmin: [
              stat(
                "Active users",
                staff.filter((u) => u.status === "Active").length || undefined,
                Users,
                "/admin/team",
              ),
              stat(
                "Pending access",
                staff.length
                  ? staff.filter((u) => u.status === "Invited").length
                  : undefined,
                UserRound,
                "/admin/team",
                undefined,
                "warning",
              ),
              stat(
                "Failed integrations",
                fails.length
                  ? fails.filter((f) => f.state === "Failed").length
                  : undefined,
                Plug,
                "/integrations",
                undefined,
                "danger",
              ),
              stat(
                "Security events",
                auditRows.length
                  ? auditRows.filter((a) => a.source === "system").length
                  : undefined,
                ShieldAlert,
                "/admin/audit",
                undefined,
                "warning",
              ),
            ],
          };

          const financeCards = (
            <Card
              title="Finance overview"
              action={
                <span className="text-[13px] text-ink-2">
                  Actual cash · {range}
                </span>
              }
            >
              <StatGrid>
                <StatCard
                  tinted
                  tone="success"
                  icon={ArrowDown}
                  label="Money received"
                  value={finance.received && formatMoney(finance.received)}
                  href="/finance/payments"
                />
                <StatCard
                  tinted
                  tone="warning"
                  icon={FileText}
                  label="Outstanding invoices"
                  value={
                    finance.outstanding && formatMoney(finance.outstanding)
                  }
                  href="/finance/invoices"
                />
                <StatCard
                  tinted
                  tone="danger"
                  icon={Wallet}
                  label="Expenses"
                  value={finance.expenses && formatMoney(finance.expenses)}
                  href="/finance/expenses"
                />
                <StatCard
                  tinted
                  tone="info"
                  icon={BarChart3}
                  label="Net cash movement"
                  value={finance.net && formatMoney(finance.net)}
                  href="/finance"
                />
              </StatGrid>
              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-4">
                <StatCard
                  icon={Minus}
                  tone="neutral"
                  label="Refunds"
                  value={finance.refunds && formatMoney(finance.refunds)}
                  href="/finance/payments"
                />
                <div className="rounded-card border border-dashed border-line-3 p-3">
                  <p className="text-xs font-bold uppercase tracking-[0.11em] text-navy">
                    Forecast — not collected
                  </p>
                  <p className="text-[26px] font-bold">
                    {formatMoney(finance.forecast)}
                  </p>
                  <p className="text-xs text-ink-2">
                    Pipeline expectation, kept separate from actual cash.
                  </p>
                </div>
              </div>
              {finance.received ? (
                <p className="mt-3 text-xs text-ink-2">
                  Illustrative demo figures.
                </p>
              ) : (
                <p className="mt-3 text-xs text-ink-2">
                  “—” until an accounting source is connected. Turn on demo
                  figures under “Demo data”.
                </p>
              )}
            </Card>
          );

          const pipeline = (
            <Card
              title="Pipeline by stage"
              action={
                <LinkButton href="/leads" variant="ghost" size="sm">
                  Open board
                </LinkButton>
              }
            >
              <BarList
                label="Leads by stage"
                data={countBy(
                  allLeads,
                  leadStages.map((s) => [s.id, s.label]),
                  (l) => l.stageId,
                )}
              />
            </Card>
          );
          const attention = (
            <Card title="Needs attention">
              <ul className="divide-y divide-line text-[14px]">
                {unassigned.slice(0, 3).map((l) => (
                  <li
                    key={l.id}
                    className="flex items-center justify-between gap-2 py-2"
                  >
                    <span className="min-w-0 truncate">
                      Unassigned lead: {l.fullName}
                    </span>
                    <LinkButton href={`/leads/${l.id}`} size="sm">
                      Assign
                    </LinkButton>
                  </li>
                ))}
                {role === "owner" || role === "ops"
                  ? fails
                      .filter((f) => f.state === "Failed")
                      .map((f) => (
                        <li
                          key={f.id}
                          className="flex items-center justify-between gap-2 py-2"
                        >
                          <span>Failed integration: {f.reason}</span>
                          <LinkButton href="/integrations" size="sm">
                            Review
                          </LinkButton>
                        </li>
                      ))
                  : null}
                {money
                  ? exps
                      .filter((e) => e.status === "Submitted")
                      .map((e) => (
                        <li
                          key={e.id}
                          className="flex items-center justify-between gap-2 py-2"
                        >
                          <span>Expense awaiting approval: {e.vendor}</span>
                          <LinkButton href="/finance/expenses" size="sm">
                            Open
                          </LinkButton>
                        </li>
                      ))
                  : null}
                {!unassigned.length && !fails.length ? (
                  <li className="py-2 text-ink-2">Nothing needs attention.</li>
                ) : null}
              </ul>
            </Card>
          );
          const schedule = (items: typeof todays, heading: string) => (
            <Card
              title={heading}
              action={
                <LinkButton href="/appointments" variant="ghost" size="sm">
                  Calendar
                </LinkButton>
              }
            >
              {items.length ? (
                <ul className="divide-y divide-line">
                  {items.map((a) => (
                    <li
                      key={a.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2"
                    >
                      <span className="min-w-0">
                        <span className="font-semibold">
                          {heading.startsWith("Upcoming")
                            ? `${dayKey(a.start)} · `
                            : ""}
                          {formatTime(a.start)}
                        </span>{" "}
                        · {leadName(allLeads, a.leadId)}
                        <span className="block text-[13px] text-ink-2">
                          {a.purpose} · {nameOf(a.counsellorId)}
                        </span>
                      </span>
                      <StatusBadge status={a.status} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-ink-2">No appointments.</p>
              )}
            </Card>
          );
          const workload = (
            <Card title="Counsellor workload">
              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead>
                    <tr className="bg-page text-left">
                      <th className="px-2 py-2">Counsellor</th>
                      <th className="px-2 text-right">Active leads</th>
                      <th className="px-2 text-right">Open tasks</th>
                      <th className="px-2 text-right">Overdue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {staff
                      .filter((u) => u.role === "counsellor")
                      .map((u) => (
                        <tr key={u.id} className="h-10 border-t border-line">
                          <td className="px-2">{u.name}</td>
                          <td className="px-2 text-right">
                            {active.filter((l) => l.ownerId === u.id).length}
                          </td>
                          <td className="px-2 text-right">
                            {
                              allTasks.filter(
                                (t) => t.ownerId === u.id && t.state !== "Done",
                              ).length
                            }
                          </td>
                          <td className="px-2 text-right">
                            {
                              allTasks.filter(
                                (t) =>
                                  t.ownerId === u.id &&
                                  t.state !== "Done" &&
                                  dayKey(t.dueAt) < today,
                              ).length
                            }
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </Card>
          );
          const sourceCard = (
            <Card title="Leads by source">
              <BarList
                label="Leads by source"
                data={countBy(
                  allLeads,
                  Object.entries(channelLabels).filter(
                    ([id]) => id !== "instagram",
                  ),
                  (l) => l.source,
                )}
              />
            </Card>
          );
          const destinationCard = (
            <Card title="Destinations">
              <BarList
                label="Leads by destination"
                data={countBy(
                  allLeads,
                  destinations.map((d) => [d, d]),
                  (l) => l.destination,
                )}
              />
            </Card>
          );
          const serviceCard = (
            <Card title="Services">
              <BarList
                label="Leads by service"
                data={countBy(
                  allLeads,
                  services.map((s) => [s, s]),
                  (l) => l.service,
                )}
              />
            </Card>
          );
          const applications = (
            <Card
              title="Application overview"
              action={
                <LinkButton href="/applications" variant="ghost" size="sm">
                  View all
                </LinkButton>
              }
            >
              <BarList
                label="Cases by stage"
                data={[...new Set(caseRows.map((c) => c.stage))].map((s) => ({
                  label: s,
                  value: caseRows.filter((c) => c.stage === s).length,
                }))}
              />
            </Card>
          );
          const handoffCard = (
            <Card
              title={mine ? "My handoffs" : "Open handoffs"}
              action={
                <LinkButton href="/handoffs" variant="ghost" size="sm">
                  Queue
                </LinkButton>
              }
            >
              <ul className="divide-y divide-line">
                {hos
                  .filter(
                    (h) =>
                      h.status !== "Resolved" &&
                      (!mine || !h.assigneeId || h.assigneeId === me),
                  )
                  .map((h) => (
                    <li key={h.id} className="py-2">
                      <span className="font-medium">{h.person}</span>
                      <span className="flex flex-wrap gap-2 text-[13px] text-ink-2">
                        <ChannelLabel channel={h.channel} />· {h.reason}
                      </span>
                    </li>
                  ))}
              </ul>
            </Card>
          );
          const recent = (
            <Card title="Recent activity">
              <Timeline
                items={[...acts]
                  .sort((a, b) => b.at.localeCompare(a.at))
                  .slice(0, 5)
                  .map((a) => ({
                    id: a.id,
                    title: (
                      <Link
                        className="hover:underline"
                        href={`/leads/${a.leadId}`}
                      >
                        {a.text} · {leadName(allLeads, a.leadId)}
                      </Link>
                    ),
                    at: a.at,
                    meta: a.actor,
                  }))}
              />
            </Card>
          );
          const taskList = (
            <Card
              title="My task list"
              action={
                <LinkButton href="/tasks" variant="ghost" size="sm">
                  All tasks
                </LinkButton>
              }
            >
              <ul className="divide-y divide-line">
                {myTasks
                  .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
                  .slice(0, 6)
                  .map((t) => (
                    <li
                      key={t.id}
                      className="flex flex-wrap justify-between gap-2 py-2"
                    >
                      <span>
                        {t.title} · {leadName(allLeads, t.leadId)}
                      </span>
                      <StatusBadge
                        status={
                          dayKey(t.dueAt) < today
                            ? "Overdue"
                            : dayKey(t.dueAt) === today
                              ? "Due today"
                              : t.state
                        }
                      />
                    </li>
                  ))}
              </ul>
            </Card>
          );
          const grid = (...children: ReactNode[]) => (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {children}
            </div>
          );

          if (role === "counsellor") {
            return (
              <div className="space-y-5">
                <StatGrid>{cards.counsellor}</StatGrid>
                {grid(
                  <div key="t">{taskList}</div>,
                  <div key="s">
                    {schedule(upcoming, "Upcoming appointments")}
                  </div>,
                  <div key="h">{handoffCard}</div>,
                  <div key="r">{recent}</div>,
                )}
              </div>
            );
          }
          if (role === "finance") {
            return (
              <div className="space-y-5">
                {financeCards}
                <Card title="Cash movement">
                  <ColumnChart
                    label="Cash movement by week"
                    data={finance.movement}
                    series={[
                      { key: "received", label: "Received", color: "navy" },
                      { key: "expenses", label: "Expenses", color: "gold" },
                    ]}
                  />
                </Card>
                <TransactionsTable />
                {attention}
              </div>
            );
          }
          if (role === "marketing") {
            return (
              <div className="space-y-5">
                <StatGrid>{cards.marketing}</StatGrid>
                {grid(
                  <div key="s">{sourceCard}</div>,
                  <div key="d">{destinationCard}</div>,
                )}
                <Notice>
                  Aggregated figures only. Names, notes and documents are not
                  shown to this role.
                </Notice>
              </div>
            );
          }
          if (role === "sysadmin") {
            return (
              <div className="space-y-5">
                <StatGrid>{cards.sysadmin}</StatGrid>
                {grid(
                  <Card key="h" title="System health">
                    <p className="text-ink-2">
                      No integrations are configured in this demo.
                    </p>
                    <LinkButton href="/integrations" className="mt-2">
                      Open integrations
                    </LinkButton>
                  </Card>,
                  <Card key="p" title="Recent permission changes">
                    <Timeline
                      items={auditRows
                        .filter((a) => /role|access/i.test(a.action))
                        .map((a) => ({
                          id: a.id,
                          title: `${a.action}: ${a.object}`,
                          at: a.at,
                          meta: a.actor,
                        }))}
                    />
                  </Card>,
                )}
              </div>
            );
          }
          if (role === "reviewer") {
            return (
              <div className="space-y-5">
                <Notice>
                  Read-only access to approved reports, ledger records and audit
                  evidence.
                </Notice>
                <div className="flex flex-wrap gap-2">
                  <LinkButton href="/reports">Reports</LinkButton>
                  <LinkButton href="/finance">Ledger records</LinkButton>
                  <LinkButton href="/admin/audit">Audit log</LinkButton>
                </div>
                <TransactionsTable />
              </div>
            );
          }
          return (
            <div className="space-y-5">
              <StatGrid>
                {role === "ops" ? cards.ops : cards.operations}
              </StatGrid>
              {role === "owner" ? financeCards : null}
              {role === "owner" ? (
                <div className="grid grid-cols-1 gap-4 2xl:grid-cols-[3fr_2fr]">
                  <TransactionsTable />
                  <PermissionSummary />
                </div>
              ) : null}
              {grid(
                <div key="p">{pipeline}</div>,
                <div key="a">{attention}</div>,
                <div key="t">{schedule(todays, "Today's appointments")}</div>,
                <div key="u">
                  {schedule(upcoming, "Upcoming appointments")}
                </div>,
                <div key="w">{workload}</div>,
                <div key="ap">{applications}</div>,
              )}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
                {sourceCard}
                {destinationCard}
                {serviceCard}
                {handoffCard}
                {recent}
              </div>
            </div>
          );
        }}
      </DataState>
    </>
  );
}
