import type { ReactNode } from "react";
/**
 * Plain-language wording for money records. The stored values keep their
 * accounting names; only what people read is changed, and it is changed here.
 */
import { Badge } from "@/components/ui/badge";
import { statusTones } from "@/config/status";

const words = {
  bill: {
    Draft: "Not finalised",
    Issued: "Waiting for payment",
    "Partly paid": "Partly paid",
    Overdue: "Late",
    Completed: "Paid in full",
    Voided: "Cancelled",
  },
  payment: {
    Pending: "To be confirmed",
    Completed: "Confirmed",
    Failed: "Did not go through",
    Reversed: "Undone",
  },
  kind: {
    Payment: "Money in",
    Refund: "Money returned",
    Reversal: "Correction",
  },
  spending: {
    Submitted: "Waiting for approval",
    Approved: "Approved",
    Rejected: "Rejected",
  },
  bankLine: {
    Matched: "Matches",
    Unmatched: "No matching payment",
    Difference: "Amount differs",
  },
} as const;

export type WordGroup = keyof typeof words;

export const plain = (group: WordGroup, value: string) =>
  (words[group] as Record<string, string>)[value] ?? value;

export function MoneyStatus({
  group,
  status,
}: {
  group: WordGroup;
  status: string;
}) {
  return (
    <Badge tone={statusTones[status] ?? "neutral"}>
      {plain(group, status)}
    </Badge>
  );
}

const glossary: [term: string, meaning: string, accounting: string][] = [
  ["Bill", "A request asking a client to pay for a service.", "Invoice"],
  ["Receipt", "Proof given to a client that they paid.", "Receipt"],
  ["Money received", "Money clients have actually paid.", "Collections"],
  [
    "Still to be paid",
    "Money on bills that clients have not paid yet.",
    "Outstanding, receivables",
  ],
  ["Late", "The date to pay has passed.", "Overdue"],
  [
    "Office spending",
    "Money the office paid out, such as rent or advertising.",
    "Expenses",
  ],
  ["Money returned", "Money given back to a client.", "Refund"],
  [
    "Money left over",
    "Money received, minus money returned and approved spending.",
    "Net cash movement",
  ],
  [
    "Expected, not yet received",
    "A guess about future money. It is not in hand.",
    "Forecast",
  ],
  [
    "Checked with bank",
    "Someone confirmed the payment appears on the bank statement.",
    "Reconciled",
  ],
  ["Cancel a bill", "The bill stays on record, marked Cancelled.", "Void"],
  [
    "Correction",
    "A new entry that undoes a mistake. Nothing is erased.",
    "Reversal",
  ],
];

/** Closed until asked for, so it never gets in the way of the figures. */
export function WordGuide({ children }: { children: ReactNode }) {
  return (
    <details className="text-xs text-ink-2 open:rounded-card open:bg-surface open:px-5 open:py-3 open:shadow-card">
      <summary>
        CRM records, not your official accounts.{" "}
        <span className="font-semibold text-navy underline">
          What do these words mean?
        </span>
      </summary>
      <p className="mt-1">{children}</p>
      <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-3 md:grid-cols-2 xl:grid-cols-3">
        {glossary.map(([term, meaning, accounting]) => (
          <div key={term}>
            <dt className="text-xs font-semibold">{term}</dt>
            <dd className="text-xs text-ink-2">
              {meaning}
              {accounting === term ? null : (
                <span className="block text-xs">
                  Accountants call this: {accounting}
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
