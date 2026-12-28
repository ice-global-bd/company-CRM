"use client";
import { Check, Minus, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { Card, Notice } from "@/components/ui/card";
import { DataState } from "@/components/ui/states";
import { statusTones } from "@/config/status";
import { useList } from "@/data";
import { plain } from "@/features/finance/words";
import { leadName } from "@/features/shared/lookups";
import { formatDate, formatMoney } from "@/lib/format";

export function TransactionsTable() {
  const invoices = useList("invoices");
  const payments = useList("payments");
  const expenses = useList("expenses");
  const leads = useList("leads");
  return (
    <Card
      title="Latest money activity"
      action={
        <LinkButton href="/finance" variant="ghost" size="sm">
          View all
        </LinkButton>
      }
    >
      <DataState queries={[invoices, payments, expenses, leads]}>
        {(inv, pay, exp, people) => {
          const rows = [
            ...pay.map((p) => ({
              id: p.id,
              at: p.at,
              ref: p.reference,
              type: plain("kind", p.kind),
              client: leadName(
                people,
                inv.find((i) => i.id === p.invoiceId)?.leadId,
              ),
              amount: p.amount,
              status: p.status,
              label: plain("payment", p.status),
            })),
            ...inv
              .filter((i) => i.issuedAt)
              .map((i) => ({
                id: i.id,
                at: i.issuedAt as string,
                ref: i.number,
                type: "Bill sent to client",
                client: leadName(people, i.leadId),
                amount: i.total,
                status: i.status === "Issued" ? "Pending" : i.status,
                label: plain("bill", i.status),
              })),
            ...exp.map((e) => ({
              id: e.id,
              at: e.at,
              ref: e.id,
              type: "Office spending",
              client: e.vendor,
              amount: e.amount,
              status: e.status,
              label: plain("spending", e.status),
            })),
          ]
            .sort((a, b) => b.at.localeCompare(a.at))
            .slice(0, 6);
          if (!rows.length) return <p className="text-ink-2">— Nothing yet.</p>;
          return (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-[0.875rem]">
                <thead>
                  <tr className="bg-page text-left text-[0.8125rem]">
                    {["Date", "Reference no.", "Type", "From / paid to"].map(
                      (h) => (
                        <th key={h} className="px-2 py-2">
                          {h}
                        </th>
                      ),
                    )}
                    <th className="px-2 text-right">Amount</th>
                    <th className="px-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="h-[52px] border-t border-line">
                      <td className="whitespace-nowrap px-2">
                        {formatDate(r.at)}
                      </td>
                      <td className="px-2">{r.ref}</td>
                      <td className="px-2">{r.type}</td>
                      <td className="max-w-44 truncate px-2">{r.client}</td>
                      <td className="whitespace-nowrap px-2 text-right tabular-nums">
                        {formatMoney(r.amount)}
                      </td>
                      <td className="px-2">
                        <Badge tone={statusTones[r.status] ?? "neutral"}>
                          {r.label}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }}
      </DataState>
    </Card>
  );
}

const columns = ["Leads", "Appointments", "Bills", "Reports", "Manage access"];
/** Reproduces the concept screen. Differences from spec 1.2 await the owner's decision (spec 18.10). */
const concept: [string, boolean[]][] = [
  ["Counsellor", [true, true, false, false, false]],
  ["Finance", [false, true, true, true, false]],
  ["Manager", [true, true, true, true, false]],
  ["Admin", [true, true, true, true, true]],
];

export function PermissionSummary() {
  return (
    <Card
      title="Team permissions"
      action={
        <LinkButton href="/admin/team" variant="ghost" size="sm">
          Manage
        </LinkButton>
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-[0.875rem]">
          <thead>
            <tr className="bg-page text-[0.8125rem]">
              <th className="px-2 py-2 text-left">Role</th>
              {columns.map((c) => (
                <th key={c} className="px-1">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {concept.map(([role, grants]) => (
              <tr key={role} className="h-[52px] border-t border-line">
                <th scope="row" className="px-2 text-left font-semibold">
                  {role}
                </th>
                {columns.map((c, i) => (
                  <td key={c} className="text-center">
                    {grants[i] ? (
                      <span className="inline-flex size-6 items-center justify-center rounded-full bg-brand text-on-brand">
                        <Check className="size-4" aria-label="Allowed" />
                      </span>
                    ) : (
                      <Minus
                        className="mx-auto size-4 text-line-3"
                        aria-label="Not allowed"
                      />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="my-2 text-[0.8125rem] text-ink-2">
        Concept summary, not yet confirmed. Only owners and administrators
        change access.
      </p>
      <Notice icon={ShieldCheck}>
        Changes recorded with user, time and action.
      </Notice>
    </Card>
  );
}
