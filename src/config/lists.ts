import type { Channel, RoleId, Tone } from "@/data/types";

/** Configurable lists. Components never hard-code these names. */
export const leadStages: {
  id: string;
  label: string;
  tone: Tone;
  column: string;
}[] = [
  { id: "new", label: "New", tone: "info", column: "new" },
  { id: "contacted", label: "Contacted", tone: "info", column: "contacted" },
  { id: "qualified", label: "Qualified", tone: "success", column: "qualified" },
  { id: "booked", label: "Consultation booked", tone: "ai", column: "booked" },
  { id: "proposal", label: "Proposal", tone: "ai", column: "proposal" },
  { id: "won", label: "Won", tone: "success", column: "closed" },
  { id: "nurture", label: "Nurture", tone: "neutral", column: "closed" },
  { id: "lost", label: "Closed – lost", tone: "neutral", column: "closed" },
];

export const boardColumns = [
  { id: "new", label: "New", dropStage: "new", tint: "bg-info-bg" },
  {
    id: "contacted",
    label: "Contacted",
    dropStage: "contacted",
    tint: "bg-info-bg",
  },
  {
    id: "qualified",
    label: "Qualified",
    dropStage: "qualified",
    tint: "bg-success-bg",
  },
  {
    id: "booked",
    label: "Consultation booked",
    dropStage: "booked",
    tint: "bg-ai-bg",
  },
  {
    id: "proposal",
    label: "Proposal",
    dropStage: "proposal",
    tint: "bg-ai-bg",
  },
  {
    id: "closed",
    label: "Won / Closed",
    dropStage: "won",
    tint: "bg-success-bg",
  },
] as const;

export const lostReasons = [
  "No response",
  "Chose another provider",
  "Postponed plans",
  "Out of scope",
  "Other",
];

export const destinations = [
  "Canada",
  "Australia",
  "New Zealand",
  "Poland",
  "Europe / EU",
  "Malaysia",
  "Turkey",
];

export const services = [
  "Study abroad counselling",
  "University application",
  "Student visa guidance",
  "Work visa guidance",
  "General consultation",
];

export const intakes = [
  "Jan 2027",
  "Feb 2027",
  "Jul 2027",
  "Sep 2027",
  "Not sure",
];

export const channelLabels: Record<Channel, string> = {
  web_chat: "Website chat",
  whatsapp: "WhatsApp",
  messenger: "Messenger",
  instagram: "Instagram (later)",
  web_form: "Website form",
  manual: "Manual",
  other: "Referral / Other",
};

export const roleLabels: Record<RoleId, string> = {
  owner: "Owner",
  sysadmin: "System administrator",
  ops: "Operations manager",
  counsellor: "Counsellor",
  finance: "Finance officer",
  marketing: "Marketing / content",
  reviewer: "Read-only reviewer",
};

export const caseStages = [
  "Preparing",
  "Documents pending",
  "Submitted",
  "Decision pending",
  "Completed",
  "Withdrawn",
];

export const contactOutcomes = [
  "Successfully contacted",
  "No answer",
  "Phone switched off",
  "Interested",
  "Not interested",
  "Requested callback",
  "Appointment booked",
];

export const contactMethods = [
  "Phone",
  "WhatsApp",
  "Messenger",
  "Email",
  "In person",
];

export const appointmentChannels = [
  "Office visit",
  "Phone",
  "Video call",
  "WhatsApp call",
];

export const documentCategories = [
  "CV",
  "Academic certificate",
  "Transcript",
  "English test result",
  "Financial document",
  "Experience letter",
  "Other",
];

export const handoffReasons = [
  "Asked for a person",
  "Complex eligibility",
  "Uncertain or unavailable information",
  "Complaint or sensitive case",
  "Application help",
  "Professional review needed",
];

export const accountingSource = "Accounting system: not yet configured";
