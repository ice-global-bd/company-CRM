import type { ModuleKey } from "@/config/roles";

export interface ReportInfo {
  slug: string;
  title: string;
  text: string;
  /** Which kind of figures it holds, used for role visibility. */
  area: Extract<ModuleKey, "leads" | "tasks" | "finance" | "team" | "chatbot">;
  definitions: [string, string][];
}

const r = (
  slug: string,
  title: string,
  area: ReportInfo["area"],
  text: string,
  definitions: [string, string][],
): ReportInfo => ({ slug, title, area, text, definitions });

export const reports: ReportInfo[] = [
  r(
    "source-channel",
    "Source and channel",
    "leads",
    "Where enquiries come from.",
    [
      [
        "New valid leads",
        "Unique enquiries after duplicate resolution, by source/campaign",
      ],
      [
        "Cost per qualified lead",
        "Media spend ÷ unique qualified leads, attribution rule stated",
      ],
    ],
  ),
  r(
    "response-time",
    "Response time",
    "tasks",
    "Time to the first human reply.",
    [
      [
        "First human response",
        "Lead creation to first human reply; median and 90th percentile; automatic acknowledgements shown separately",
      ],
    ],
  ),
  r("lead-quality", "Lead quality", "leads", "Qualified enquiries.", [
    [
      "Qualified enquiries",
      "Leads meeting documented operational criteria; not an admission result",
    ],
    ["Lead-to-paid", "New paying clients ÷ qualified leads"],
  ]),
  r(
    "appointments",
    "Appointments and attendance",
    "tasks",
    "Bookings and attendance.",
    [
      [
        "Consultation booking rate",
        "Booked ÷ qualified leads, with period stated",
      ],
      ["Attendance rate", "Attended ÷ sessions due in the same cohort"],
    ],
  ),
  r(
    "stage-conversion",
    "Stage conversion",
    "leads",
    "Leads by pipeline stage.",
    [
      ["Stage count", "Leads currently in each configured stage"],
      [
        "Acquisition cost",
        "Paid-media-only and fully loaded cost ÷ new paying clients",
      ],
    ],
  ),
  r("services", "Services sold", "finance", "Service cases by type.", [
    ["Services sold", "Cases opened by service type in the period"],
  ]),
  r("revenue", "Revenue and receivables", "finance", "Invoices by status.", [
    [
      "Collected revenue / gross profit",
      "Net collected after refunds and discounts, less direct delivery cost",
    ],
    [
      "Cash controls",
      "Outstanding, ageing, refunds, unreconciled, awaiting approval, net movement",
    ],
  ]),
  r(
    "cash-movement",
    "Reconciled cash movement",
    "finance",
    "Reconciled payments only.",
    [
      [
        "Net movement",
        "Reconciled receipts less reconciled payments out, from the accounting source",
      ],
    ],
  ),
  r("workload", "Counsellor workload", "team", "Open work by counsellor.", [
    ["Open tasks", "Tasks not marked Done"],
    [
      "Service quality",
      "Complaints, refund requests, unresolved questions, overdue milestones, referrals",
    ],
  ]),
  r("chatbot", "Chatbot", "chatbot", "Conversations by channel.", [
    [
      "Handoff rate",
      "Conversations handed to staff ÷ all conversations, with period and base count",
    ],
  ]),
];

/** Spec 4.3: which report areas a role with limited report access may open. */
export const limitedAreas: Record<string, ReportInfo["area"][]> = {
  sysadmin: ["team", "chatbot"],
  counsellor: ["leads", "tasks"],
  finance: ["finance"],
  marketing: ["leads", "chatbot"],
  reviewer: ["finance"],
};
