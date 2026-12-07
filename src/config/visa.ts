import type { VisaCategoryId, VisaType } from "@/data/types";

export const visaCategoryIds: VisaCategoryId[] = [
  "business",
  "student",
  "tourist",
  "work",
  "family",
  "nomad",
];

export const visaLabels: Record<VisaCategoryId, string> = {
  business: "Business Visa",
  student: "Student Visa",
  tourist: "Tourist Visa",
  work: "Work Visa",
  family: "Family Visa",
  nomad: "Digital Nomad Visa",
};

/** The category tag colour; the label is always written out as well. */
export const visaTags: Record<VisaCategoryId, string> = {
  business: "Business",
  student: "Student",
  tourist: "Tourist",
  work: "Work",
  family: "Family",
  nomad: "Digital nomad",
};

type Need = [
  label: string,
  category: string,
  required?: boolean,
  expires?: boolean,
];

const common: Need[] = [
  ["Passport copy", "Identity", true, true],
  ["Passport photograph", "Identity", true],
  ["CV or profile summary", "Application forms", false],
];

function type(id: VisaCategoryId, stages: string[], needs: Need[]): VisaType {
  return {
    id,
    stages,
    requirements: [...common, ...needs].map(
      ([label, category, required = true, expires = false], i) => ({
        id: `${id}-${i + 1}`,
        label,
        category,
        required,
        expires,
      }),
    ),
  };
}

/**
 * EXAMPLE checklists and stages so the workspace can be demonstrated. They are
 * not official visa requirements; the owner must supply and approve the real ones.
 */
export const defaultVisaTypes: VisaType[] = [
  type(
    "business",
    [
      "Assessment",
      "Business documents",
      "Application submitted",
      "Interview or biometrics",
      "Decision",
      "Completed",
    ],
    [
      ["Invitation letter", "Supporting letters"],
      ["Company registration", "Business"],
      ["Bank statement", "Financial", true, true],
    ],
  ),
  type(
    "student",
    [
      "Assessment",
      "Admission application",
      "Offer received",
      "Visa documents",
      "Visa submitted",
      "Decision",
      "Completed",
    ],
    [
      ["Academic certificates", "Academic"],
      ["Transcripts", "Academic"],
      ["English test result", "Language", true, true],
      ["Offer letter", "Supporting letters"],
      ["Bank statement", "Financial", true, true],
      ["Sponsor letter", "Financial", false],
    ],
  ),
  type(
    "tourist",
    [
      "Assessment",
      "Documents",
      "Application submitted",
      "Decision",
      "Completed",
    ],
    [
      ["Travel itinerary", "Travel"],
      ["Accommodation booking", "Travel"],
      ["Travel insurance", "Insurance", true, true],
      ["Bank statement", "Financial", true, true],
    ],
  ),
  type(
    "work",
    [
      "Assessment",
      "Job offer",
      "Work permit",
      "Visa documents",
      "Visa submitted",
      "Decision",
      "Completed",
    ],
    [
      ["Job offer or contract", "Employment"],
      ["Experience letters", "Employment"],
      ["Trade or skill certificates", "Academic", false],
      ["Medical report", "Medical", true, true],
      ["Police clearance", "Identity", true, true],
    ],
  ),
  type(
    "family",
    [
      "Assessment",
      "Relationship evidence",
      "Sponsor documents",
      "Application submitted",
      "Interview",
      "Decision",
      "Completed",
    ],
    [
      ["Relationship certificate", "Family"],
      ["Sponsor identity document", "Family", true, true],
      ["Sponsor income evidence", "Financial"],
      ["Accommodation evidence", "Family"],
    ],
  ),
  type(
    "nomad",
    [
      "Assessment",
      "Income evidence",
      "Application submitted",
      "Decision",
      "Completed",
    ],
    [
      ["Proof of remote work", "Employment"],
      ["Income statements", "Financial", true, true],
      ["Health insurance", "Insurance", true, true],
      ["Police clearance", "Identity", true, true],
    ],
  ),
];

/**
 * Ready-made document categories. Staff can add their own when uploading;
 * those are shared through the documents that use them.
 */
export const documentGroups = [
  "Personal",
  "Identity",
  "University",
  "Application forms",
  "Academic",
  "Language",
  "Employment",
  "Business",
  "Family",
  "Financial",
  "Payment",
  "Insurance",
  "Medical",
  "Travel",
  "Supporting letters",
  "Other",
];

export const reviewStatuses = [
  "Submitted",
  "Under review",
  "Needs correction",
  "Rejected",
  "Approved",
] as const;
export const acceptedFiles = ".pdf,.jpg,.jpeg,.png,.docx";
export const maxFileMb = 10;
