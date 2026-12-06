/**
 * The demonstration's finance totals, added up from its own records so the cards
 * agree with the lists. The rules follow the backend (finance.service.ts).
 */
import type { FinanceSummary } from "../adapter";
import { demoForecast, fixtures } from "./fixtures";

const DHAKA = 6 * 3_600_000;
const DAY = 86_400_000;
const bdt = (amount: number) => ({ amount, currency: "BDT" });
const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

export function demoSummary(range: string, empty: boolean): FinanceSummary {
  if (empty)
    return {
      received: null,
      outstanding: null,
      expenses: null,
      refunds: null,
      net: null,
      forecast: null,
      movement: [],
    };
  const local = new Date(Date.now() + DHAKA);
  const year = local.getUTCFullYear();
  const month = local.getUTCMonth();
  const tomorrow = Date.UTC(year, month, local.getUTCDate() + 1);
  const periods: Record<string, [number, number]> = {
    "This month": [Date.UTC(year, month, 1), Date.UTC(year, month + 1, 1)],
    "Last month": [Date.UTC(year, month - 1, 1), Date.UTC(year, month, 1)],
    "This year": [Date.UTC(year, 0, 1), Date.UTC(year + 1, 0, 1)],
    "Last 7 days": [tomorrow - 7 * DAY, tomorrow],
    "Last 14 days": [tomorrow - 14 * DAY, tomorrow],
    "Last 30 days": [tomorrow - 30 * DAY, tomorrow],
    "Last 90 days": [tomorrow - 90 * DAY, tomorrow],
    "All time": [tomorrow - 210 * DAY, tomorrow],
  };
  const [from, to] =
    periods[range] ?? (periods["All time"] as [number, number]);
  // Months for long periods, weeks for short ones.
  const byMonth = to - from > 100 * DAY;
  const first = new Date(from);
  const monthIndex = (time: number) => {
    const date = new Date(time);
    return (
      (date.getUTCFullYear() - first.getUTCFullYear()) * 12 +
      date.getUTCMonth() -
      first.getUTCMonth()
    );
  };
  const count = byMonth
    ? monthIndex(Math.min(to, tomorrow) - 1) + 1
    : Math.ceil((to - from) / (7 * DAY));
  const movement = Array.from({ length: count }, (_, i) => ({
    label: byMonth
      ? (months[(first.getUTCMonth() + i) % 12] as string)
      : `Week ${i + 1}`,
    received: 0,
    expenses: 0,
  }));
  const bucket = (at: string) => {
    const time = Date.parse(at) + DHAKA;
    if (time < from || time >= to) return undefined;
    return byMonth ? monthIndex(time) : Math.floor((time - from) / (7 * DAY));
  };
  let received = 0;
  let refunds = 0;
  let spent = 0;
  for (const p of fixtures.payments) {
    const slot = bucket(p.at);
    if (slot === undefined || p.status !== "Completed") continue;
    if (p.kind === "Refund") refunds += p.amount.amount;
    if (p.kind !== "Payment") continue;
    received += p.amount.amount;
    const week = movement[slot];
    if (week) week.received += p.amount.amount;
  }
  for (const e of fixtures.expenses) {
    const slot = bucket(e.at);
    if (slot === undefined || e.status !== "Approved") continue;
    spent += e.amount.amount;
    const week = movement[slot];
    if (week) week.expenses += e.amount.amount;
  }
  const outstanding = fixtures.invoices
    .filter((i) => ["Issued", "Partly paid", "Overdue"].includes(i.status))
    .reduce((sum, i) => sum + i.total.amount - i.paid, 0);
  return {
    received: bdt(received),
    outstanding: bdt(outstanding),
    expenses: bdt(spent),
    refunds: bdt(refunds),
    net: bdt(received - refunds - spent),
    forecast: demoForecast,
    movement,
  };
}
