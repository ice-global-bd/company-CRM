/** Configurable lists. Keep in step with the frontend's `src/config/lists.ts`. */
export const roleIds = [
  "owner",
  "sysadmin",
  "ops",
  "counsellor",
  "finance",
  "marketing",
  "reviewer",
] as const;
export type RoleId = (typeof roleIds)[number];

export const channels = [
  "web_chat",
  "whatsapp",
  "messenger",
  "instagram",
  "web_form",
  "manual",
  "other",
] as const;

export const enquiryTypes = ["study", "work", "general"] as const;

export const leadStageIds = [
  "new",
  "contacted",
  "qualified",
  "booked",
  "proposal",
  "won",
  "nurture",
  "lost",
] as const;

export const lostReasons = [
  "No response",
  "Chose another provider",
  "Postponed plans",
  "Out of scope",
  "Other",
];

export const priorities = ["Low", "Normal", "High"] as const;
export const clientStatuses = [
  "Active",
  "On hold",
  "Completed",
  "Closed",
] as const;
export const caseStatuses = [
  "Active",
  "On hold",
  "Completed",
  "Withdrawn",
] as const;
export const taskKinds = ["task", "follow_up"] as const;
export const taskStates = ["Open", "Waiting for client", "Done"] as const;
export const appointmentStatuses = [
  "Requested",
  "Confirmed",
  "Rescheduled",
  "Cancelled",
  "No-show",
  "Attended",
] as const;
export const reviewStatuses = [
  "Submitted",
  "Under review",
  "Needs correction",
  "Rejected",
  "Approved",
] as const;
export const verification = [
  "Verified",
  "Due for review",
  "Outdated",
  "Unverified",
] as const;
export const workflows = [
  "Draft",
  "In review",
  "Published",
  "Archived",
] as const;
export const outcomes = [
  "Possible match",
  "Needs counsellor review",
  "Not enough information",
] as const;
export const handoffPriorities = ["Normal", "High", "Sensitive"] as const;
export const handoffStatuses = [
  "New",
  "Claimed",
  "Contacted",
  "Resolved",
] as const;
export const userStatuses = [
  "Active",
  "Invited",
  "Suspended",
  "Deactivated",
] as const;
export const userScopes = ["Own", "Team", "All"] as const;
export const apiScopes = [
  "lead:create",
  "lead:search",
  "lead:update",
  "lead:read",
  "lead:summary",
  "lead:note",
  "followup:request",
  "handoff:create",
  "availability:read",
  "booking:write",
] as const;
export type ApiScope = (typeof apiScopes)[number];

export const maxFileBytes = 10 * 1024 * 1024;
