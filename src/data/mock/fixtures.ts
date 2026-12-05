/** Obviously fictional demonstration records. No real people, prices or results. */
import { destinations, intakes } from "@/config/lists";
import { defaultVisaTypes, visaLabels } from "@/config/visa";
import type { FinanceSummary } from "../adapter";
import type {
  Appointment,
  Channel,
  CrmRecords,
  ExtractedField,
  Field,
  Invoice,
  KnowledgeRecord,
  Lead,
  Origin,
  ResourceName,
  User,
  VisaCategoryId,
} from "../types";

const today = new Date();
/** `hour` is Asia/Dhaka (UTC+6). */
function at(days: number, hour = 10, minute = 0) {
  const d = new Date(today);
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(hour - 6, minute, 0, 0);
  return d.toISOString();
}
const pad = (n: number) => String(n).padStart(2, "0");
const pick = <T>(list: readonly T[], i: number) => list[i % list.length] as T;
const bdt = (amount: number) => ({ amount, currency: "BDT" });

const stagePlan = [
  "new",
  "new",
  "new",
  "new",
  "contacted",
  "contacted",
  "contacted",
  "qualified",
  "qualified",
  "booked",
  "booked",
  "proposal",
  "proposal",
  "won",
  "won",
  "nurture",
  "lost",
  "new",
  "contacted",
  "qualified",
  "booked",
  "won",
  "new",
  "contacted",
];
const channels: Channel[] = [
  "web_chat",
  "whatsapp",
  "messenger",
  "web_form",
  "manual",
  "other",
];
const counsellors = ["u-c1", "u-c2", "u-c3"];
const workIndexes = new Set([2, 6, 10, 15, 19, 22]);

const leads: Lead[] = stagePlan.map((stageId, i) => {
  const type = workIndexes.has(i) ? "work" : i === 17 ? "general" : "study";
  const kind =
    type === "work" ? "Worker" : type === "general" ? "Enquirer" : "Student";
  const fullName =
    i === 3
      ? "ডেমো শিক্ষার্থী ০৪"
      : i === 8
        ? "Demo Student 09 With An Unusually Long Full Name For Layout Testing"
        : `Demo ${kind} ${pad(i + 1)}`;
  const source = pick(channels, i);
  return {
    id: `LD-${1001 + i}`,
    contactId: `CT-${1001 + i}`,
    fullName,
    phone: `+880 1X00-0000${pad(i + 1)}`,
    email: `demo${pad(i + 1)}@example.com`,
    type,
    stageId,
    ownerId: i === 0 || i === 17 || i === 22 ? undefined : pick(counsellors, i),
    destination: pick(destinations, i),
    level:
      type === "study"
        ? pick(["Master's", "Bachelor's", "Diploma", "Foundation"], i)
        : undefined,
    intake: type === "study" ? pick(intakes, i) : undefined,
    service:
      type === "work"
        ? "Work visa guidance"
        : type === "general"
          ? "General consultation"
          : "Study abroad counselling",
    source,
    campaign: i % 5 === 0 ? "demo-campaign (utm_source=example)" : undefined,
    consent:
      i % 7 === 3
        ? { status: "Not recorded" }
        : i === 16
          ? { status: "Withdrawn", noticeVersion: "demo-v1", at: at(-3) }
          : {
              status: "Given",
              noticeVersion: "demo-v1",
              at: at(-20 + (i % 15)),
              marketing: i % 2 === 0,
            },
    createdAt: at(-(i % 21), 9 + (i % 8)),
    lastActivityAt: at(-(i % 5), 11 + (i % 6)),
    fromChatbot: ["web_chat", "whatsapp", "messenger"].includes(source),
    preferredHours: "Afternoon (Asia/Dhaka)",
    lostReason: stageId === "lost" ? "No response" : undefined,
    optOut: i === 16 ? "Opted out of marketing messages" : undefined,
  };
});

const field = <T>(
  value: T | null,
  origin: Origin = "self_reported",
): Field<T> => ({ value, origin, updatedAt: at(-3) });

/** Visa categories for each client, in order. Some clients have two cases. */
const clientPlan: VisaCategoryId[][] = [
  ["student"],
  ["work"],
  ["student", "tourist"],
  ["business"],
  ["family"],
  ["nomad"],
  ["work", "family"],
  ["tourist"],
  ["student"],
  ["business"],
];
const clientPeople: Lead[] = clientPlan.map((plan, i) => ({
  id: `LD-${2001 + i}`,
  contactId: `CT-${2001 + i}`,
  clientId: `CL-${3001 + i}`,
  fullName: `Demo Client ${pad(i + 1)}`,
  phone: `+880 1X00-0001${pad(i + 1)}`,
  email: `client${pad(i + 1)}@example.com`,
  type:
    plan[0] === "work" ? "work" : plan[0] === "student" ? "study" : "general",
  stageId: "won",
  ownerId: pick(counsellors, i),
  destination: pick(destinations, i + 2),
  level:
    plan[0] === "student" ? pick(["Master's", "Bachelor's"], i) : undefined,
  intake: plan[0] === "student" ? pick(intakes, i) : undefined,
  service: visaLabels[plan[0] as VisaCategoryId],
  source: pick(channels, i + 1),
  consent: { status: "Given", noticeVersion: "demo-v1", at: at(-60) },
  createdAt: at(-90 + i * 4),
  lastActivityAt: at(-(i % 6), 12),
}));
leads.push(...clientPeople);

const clients: CrmRecords["clients"][] = clientPeople.map((l, i) => ({
  id: l.clientId as string,
  leadId: l.id,
  fullName: l.fullName,
  phone: l.phone,
  email: l.email,
  dateOfBirth: `199${i % 10}-0${(i % 8) + 1}-15`,
  nationality: "Bangladeshi (demo)",
  passportNumber: `DEMO${String(100000 + i * 137)}`,
  passportExpiry: at(i === 2 ? 40 : 400 + i * 90),
  address: "Demo address, Dhaka",
  emergencyContact: "Demo relative, +880 1X00-000999",
  counsellorId: l.ownerId as string,
  teamIds: i % 3 === 0 ? ["u-ops"] : [],
  priority: pick(["High", "Normal", "Normal", "Low"] as const, i),
  status: i === 7 ? "On hold" : i === 9 ? "Completed" : "Active",
  since: at(-60 + i * 4),
  convertedFromLead: i !== 5,
}));

const cases: CrmRecords["cases"][] = clientPlan.flatMap((plan, i) =>
  plan.map((category, n) => {
    const client = clients[i] as CrmRecords["clients"];
    const stages =
      defaultVisaTypes.find((t) => t.id === category)?.stages ?? [];
    const step =
      client.status === "Completed"
        ? stages.length - 1
        : (i + n * 2) % (stages.length - 1);
    return {
      id: `SC-${401 + clientPlan.slice(0, i).flat().length + n}`,
      clientId: client.id,
      leadId: client.leadId,
      category,
      serviceType: visaLabels[category],
      country: pick(destinations, i + n),
      university:
        category === "student"
          ? `Demo University ${pick(["A", "B", "C"], i)}`
          : undefined,
      programme:
        category === "student"
          ? "Demo programme"
          : category === "work"
            ? "Demo occupation"
            : undefined,
      stage: stages[step] as string,
      ownerId: client.counsellorId,
      priority: client.priority,
      status:
        client.status === "Completed"
          ? "Completed"
          : client.status === "On hold"
            ? "On hold"
            : "Active",
      createdAt: at(-50 + i * 3),
      deadlines:
        client.status === "Completed"
          ? []
          : [
              {
                id: "d1",
                label: "Collect remaining documents",
                date: at(
                  [-2, 5, 12, 25, 3, 40, 9, 60, -6, 18][(i + n) % 10] as number,
                ),
                done: false,
              },
              {
                id: "d2",
                label: "Submit application",
                date: at(30 + i * 3 + n * 7),
                done: false,
              },
            ],
      history: [
        {
          at: at(-50 + i * 3),
          text: "Case opened",
          actor: "Demo Counsellor A",
        },
        ...stages.slice(1, step + 1).map((s, k) => ({
          at: at(-40 + i * 2 + k * 3),
          text: `Stage changed to ${s}`,
          actor: "Demo Counsellor A",
        })),
      ],
    };
  }),
);

const extracted: ExtractedField[] = [
  {
    id: "x1",
    section: "Education",
    label: "Qualification",
    value: "Diploma in Engineering",
    confidence: "High",
    state: "Pending",
  },
  {
    id: "x2",
    section: "Experience",
    label: "Latest role",
    value: "Technician, Demo Company",
    confidence: "Medium",
    state: "Pending",
  },
];

/** A document for most requirements of each case, in a spread of states. */
const reviewMix = [
  "Approved",
  "Approved",
  "Submitted",
  "Approved",
  "Needs correction",
  "Under review",
  "Approved",
  "Rejected",
] as const;
const documents: CrmRecords["documents"][] = cases.flatMap((c, ci) =>
  (
    defaultVisaTypes.find((t) => t.id === c.category)?.requirements ?? []
  ).flatMap((r, ri) => {
    if ((ci + ri) % 4 === 3 || (!r.required && ci % 2 === 1)) return [];
    const type = r.label.includes("photograph")
      ? ("image" as const)
      : ("pdf" as const);
    const status = pick(reviewMix, ci * 3 + ri);
    const fileName = `demo-${r.label.toLowerCase().split(" ").join("-")}.${type === "image" ? "jpg" : "pdf"}`;
    const when = at(-30 + ((ci + ri) % 25));
    const by = ri % 2 ? "Demo Counsellor A" : "Client";
    return [
      {
        id: `DC-${c.id.slice(3)}-${ri + 1}`,
        leadId: c.leadId,
        clientId: c.clientId,
        caseId: c.id,
        requirementId: r.id,
        name: r.label,
        category: r.category,
        description: "Demonstration record",
        type,
        sizeKb: 90 + ((ci * 13 + ri * 41) % 600),
        status,
        expiresAt: r.expires
          ? at([200, -3, 25, 400, 55][(ci + ri) % 5] as number)
          : undefined,
        uploadedAt: when,
        uploadedBy: by,
        uploadedVia: "Staff upload",
        versions: [
          {
            n: 1,
            fileName,
            sizeKb: 90 + ((ci * 13 + ri * 41) % 600),
            at: when,
            by,
          },
        ],
        comments:
          status === "Needs correction"
            ? [
                {
                  at: when,
                  by: "Demo Counsellor A",
                  text: "Demo note: the scan is cut off at the edge. Ask for a clearer copy.",
                },
              ]
            : [],
        log: [{ at: when, by, action: "Uploaded version 1" }],
        extracted: r.label.startsWith("CV")
          ? extracted.map((e) => ({ ...e }))
          : undefined,
      },
    ];
  }),
);

const studyProfiles: CrmRecords["studyProfiles"][] = leads
  .filter((l) => l.type !== "work")
  .map((l, i) => ({
    id: l.id,
    subject: field(
      pick(
        [
          "Computer Science",
          "Business Administration",
          "Public Health",
          "Civil Engineering",
        ],
        i,
      ),
    ),
    university: field(
      i % 3 === 0 ? null : `Demo University ${pick(["A", "B", "C"], i)}`,
    ),
    qualification: field(
      l.level === "Master's" ? "Bachelor's degree" : "HSC",
      i % 4 === 0 ? "staff_verified" : "self_reported",
    ),
    institution: field(`Demo College ${pad((i % 6) + 1)}`),
    passingYear: field(2021 + (i % 5)),
    grade: field(
      i % 5 === 2 ? null : { score: 3 + (i % 10) / 10, scale: 4 },
      i % 3 === 0 ? "cv_extracted" : "self_reported",
    ),
    languageTest: field(
      i % 3 === 1
        ? { test: "none" as const }
        : {
            test: i % 2 ? ("PTE" as const) : ("IELTS" as const),
            score: i % 2 ? 58 : 6.5,
          },
    ),
    budget: field(i % 4 === 3 ? null : bdt(1000000 + i * 50000), "ai_summary"),
    sponsor: field(pick(["Parents", "Self", "Relative"], i)),
    bankStatementAvailable: field(pick(["yes", "no", "not_sure"] as const, i)),
  }));

const workProfiles: CrmRecords["workProfiles"][] = leads
  .filter((l) => l.type === "work")
  .map((l, i) => ({
    id: l.id,
    occupation: field(pick(["Electrician", "Chef", "Welder", "Driver"], i)),
    education: field([pick(["SSC", "HSC", "Diploma in Engineering"], i)]),
    experience: field(
      [
        {
          role: pick(["Technician", "Assistant", "Operator"], i),
          employer: "Demo Company",
          months: 18 + i * 7,
        },
      ],
      "cv_extracted",
    ),
    skills: field([
      "Safety procedures",
      "Teamwork",
      pick(["Wiring", "Food hygiene", "MIG welding", "Route planning"], i),
    ]),
    preferredIndustry: field(
      i % 3 === 2
        ? null
        : pick(["Construction", "Hospitality", "Manufacturing"], i),
    ),
  }));

const activities: CrmRecords["activities"][] = leads.flatMap((l, i) => [
  ...(l.stageId === "new"
    ? []
    : [
        {
          id: `AC-${i}-4`,
          leadId: l.id,
          kind: "counselling" as const,
          text: "Counselling session: goals and budget discussed (demo)",
          actor: "Demo Counsellor B",
          at: at(-(i % 3), 15),
        },
        {
          id: `AC-${i}-3`,
          leadId: l.id,
          kind: "stage" as const,
          text: l.clientId
            ? "Converted from lead to client"
            : "Marked as contacted",
          actor: "Demo Counsellor A",
          at: at(-(i % 4), 11, 3),
        },
        {
          id: `AC-${i}-2`,
          leadId: l.id,
          kind: "reply" as const,
          text: "Replied via WhatsApp",
          actor: "Demo Counsellor A",
          at: at(-(i % 4) - 1, 14, 15),
        },
      ]),
  {
    id: `AC-${i}-1`,
    leadId: l.id,
    kind: "created" as const,
    text: "Lead created",
    actor: l.fromChatbot ? "Chatbot" : "Demo Counsellor A",
    at: l.createdAt,
  },
]);

const notes: CrmRecords["notes"][] = leads.slice(0, 12).map((l, i) => ({
  id: `NT-${i}`,
  leadId: l.id,
  author: "Demo Counsellor A",
  at: at(-i, 16),
  text: "Demo note: prefers a call in the afternoon. Asked about documents needed.",
}));

const tasks: CrmRecords["tasks"][] = [
  ...leads.slice(0, 20),
  ...clientPeople,
].map((l, i) => {
  const done = i % 6 === 5;
  return {
    id: `TK-${201 + i}`,
    title: l.clientId
      ? pick(
          [
            "Request missing documents",
            "Check passport validity",
            "Prepare application form",
            "Update client on progress",
          ],
          i,
        )
      : pick(
          [
            "WhatsApp follow-up",
            "Call back about intake",
            "Collect transcript",
            "Send consultation reminder",
            "Proposal follow-up",
          ],
          i,
        ),
    kind: l.clientId || i % 5 === 2 ? "task" : "follow_up",
    leadId: l.id,
    dueAt: at(pick([0, -2, 1, 0, 3, -1, 5], i), 10 + (i % 7)),
    ownerId: l.ownerId,
    priority: pick(["Normal", "High", "Low"] as const, i),
    method: pick(["WhatsApp", "Phone", "Email"], i),
    state: done ? "Done" : i % 7 === 4 ? "Waiting for client" : "Open",
    contacted: done,
    outcome: done ? "Successfully contacted" : undefined,
    completedAt: done ? at(-1, 17) : undefined,
    reminder: "1 hour before",
    repeat: "Does not repeat",
  };
});

/** [day, hour, minute, status, counsellor]. Entries 1, 3 and 4 overlap on purpose. */
const appointmentPlan: [
  number,
  number,
  number,
  Appointment["status"],
  string,
][] = [
  [0, 10, 0, "Confirmed", "u-c1"],
  [0, 11, 0, "Requested", "u-c2"],
  [0, 11, 0, "Confirmed", "u-c1"],
  [0, 11, 15, "Requested", "u-c1"],
  [0, 15, 0, "Confirmed", "u-c3"],
  [1, 10, 30, "Requested", "u-c2"],
  [2, 14, 0, "Confirmed", "u-c1"],
  [3, 12, 0, "Rescheduled", "u-c3"],
  [-1, 10, 0, "Attended", "u-c1"],
  [-2, 16, 0, "No-show", "u-c2"],
  [-4, 13, 0, "Cancelled", "u-c3"],
  [8, 10, 0, "Requested", "u-c1"],
];
const appointments: Appointment[] = appointmentPlan.map(
  ([day, hour, minute, status, counsellorId], i) => ({
    id: `AP-${301 + i}`,
    leadId: pick(leads, i + 3).id,
    purpose: pick(
      ["Initial consultation", "Document review", "Application planning"],
      i,
    ),
    counsellorId,
    start: at(day, hour, minute),
    minutes: 30,
    channel: pick(["Office visit", "Phone", "Video call", "WhatsApp call"], i),
    status,
    cancelReason:
      status === "Cancelled" ? "Client asked to cancel (demo)" : undefined,
    history: [
      { at: at(day - 3), text: "Requested" },
      ...(status === "Requested" ? [] : [{ at: at(day - 2), text: status }]),
    ],
  }),
);

const sources: CrmRecords["sources"][] = [
  {
    id: "SR-1",
    title: "Demo government guidance page",
    url: "https://example.com/government",
    type: "government",
    country: "Canada",
    checkedOn: at(-12),
    reviewer: "Demo Manager",
    status: "Verified",
  },
  {
    id: "SR-2",
    title: "Demo university admissions page",
    url: "https://example.com/university",
    type: "university",
    country: "Australia",
    checkedOn: at(-200),
    reviewer: "Demo Manager",
    status: "Due for review",
  },
  {
    id: "SR-3",
    title: "Demo third-party summary",
    url: "https://example.com/summary",
    type: "other",
    country: "Poland",
    status: "Unverified",
  },
];

const assessments: CrmRecords["assessments"][] = leads
  .slice(0, 10)
  .map((l, i) => ({
    id: l.id,
    leadId: l.id,
    programme: "(demo) programme",
    // A stale source forces counsellor review (spec 10.4).
    admission: i % 3 === 0 ? "Possible match" : "Needs counsellor review",
    visa: "Not enough information",
    financial: i % 2 ? "Needs counsellor review" : "Not enough information",
    requirements: [
      {
        label: l.type === "work" ? "Occupation criteria" : "Minimum CGPA",
        needed: "—",
        student: "—",
        origin: "self_reported",
        result: "Unknown",
      },
      {
        label: l.type === "work" ? "Work experience" : "English test",
        needed: "—",
        student: "—",
        origin: "self_reported",
        result: "Missing",
      },
    ],
    missing: ["Verified requirement values", "Financial evidence"],
    alternatives: ["Discuss another intake with a counsellor"],
    sourceIds: i % 3 === 0 ? ["SR-1"] : ["SR-2"],
    generatedAt: at(-2),
  }));

const conversations: CrmRecords["conversations"][] = [0, 1, 2, 4, 7].map(
  (n, i) => {
    const l = leads[n] as Lead;
    const linked = i !== 4;
    return {
      id: `CV-${601 + i}`,
      leadId: linked ? l.id : undefined,
      name: linked ? l.fullName : "Unlinked visitor (demo)",
      channel: pick(
        ["whatsapp", "web_chat", "messenger", "whatsapp", "web_chat"] as const,
        i,
      ),
      aiState: i % 2 ? "paused" : "active",
      unread: i < 2 ? 2 - i : 0,
      needsReply: i < 3,
      lastAt: at(0, 12 - i, 6),
      windowNote: [
        "Reply window closes in 3 h (mock)",
        undefined,
        "Template required (mock)",
        "Reply window closes in 21 h (mock)",
        undefined,
      ][i],
      summary: {
        goal: `Explore ${l.type === "work" ? "work" : "study"} options in ${l.destination}`,
        facts: ["Preferred destination shared", "Intends to start next year"],
        missing: ["English test score", "Budget confirmation"],
        asked: ["Which documents are needed?"],
        next: "Offer a consultation",
        state: "unconfirmed",
      },
    };
  },
);

const messages: CrmRecords["messages"][] = conversations.flatMap((c, i) => [
  {
    id: `${c.id}-1`,
    conversationId: c.id,
    author: "visitor" as const,
    text: "Hello, I want to know about studying abroad. (demo)",
    at: at(0, 12 - i, 0),
  },
  {
    id: `${c.id}-2`,
    conversationId: c.id,
    author: "ai" as const,
    text: "I can share general information. Requirements depend on the programme; a counsellor can confirm them.",
    at: at(0, 12 - i, 1),
    sourceIds: ["SR-1", "SR-2"],
  },
  {
    id: `${c.id}-3`,
    conversationId: c.id,
    author: "visitor" as const,
    text:
      i === 1
        ? "আমি একজন কাউন্সেলরের সাথে কথা বলতে চাই।"
        : "Can I talk to a person?",
    at: at(0, 12 - i, 3),
  },
  {
    id: `${c.id}-4`,
    conversationId: c.id,
    author: "system" as const,
    text: "Handed to counsellor",
    at: at(0, 12 - i, 4),
  },
  {
    id: `${c.id}-5`,
    conversationId: c.id,
    author: "staff" as const,
    authorName: "Demo Counsellor A",
    text: "Hello, I am here to help.",
    at: at(0, 12 - i, 5),
    delivery: i === 2 ? ("failed" as const) : ("read" as const),
  },
  {
    id: `${c.id}-6`,
    conversationId: c.id,
    author: "note" as const,
    authorName: "Demo Counsellor A",
    text: "Check intake preference on the call.",
    at: at(0, 12 - i, 6),
  },
]);

const handoffs: CrmRecords["handoffs"][] = conversations.map((c, i) => ({
  id: `HO-${701 + i}`,
  conversationId: c.id,
  leadId: c.leadId,
  person: c.name,
  channel: c.channel,
  reason: pick(
    [
      "Asked for a person",
      "Complex eligibility",
      "Complaint or sensitive case",
      "Application help",
      "Uncertain or unavailable information",
    ],
    i,
  ),
  type: i === 2 ? "work" : "study",
  destination: pick(destinations, i),
  priority: i === 2 ? "Sensitive" : i === 1 ? "High" : "Normal",
  status: pick(["New", "New", "New", "Claimed", "Resolved"] as const, i),
  assigneeId: i === 3 ? "u-c1" : i === 4 ? "u-c2" : undefined,
  createdAt: at(0, 7 + i),
  summary:
    "Visitor asked to speak with a counsellor after general questions. (demo)",
  nextStep: "Reply in the same channel and offer a consultation.",
}));

const invoiceStates: Invoice["status"][] = [
  "Completed",
  "Partly paid",
  "Issued",
  "Overdue",
  "Draft",
  "Overdue",
  "Completed",
  "Voided",
];
const invoices: Invoice[] = invoiceStates.map((status, i) => ({
  id: `IV-${801 + i}`,
  number: `DEMO-INV-${pad(i + 1)}`,
  leadId: pick(cases, i).leadId,
  caseId: pick(cases, i).id,
  issuedAt: status === "Draft" ? undefined : at(-25 + i * 2),
  dueAt: at(status === "Overdue" ? -5 : 10 + i),
  total: bdt(10000 + i * 1000),
  paid:
    status === "Completed"
      ? 10000 + i * 1000
      : status === "Partly paid"
        ? 5000
        : 0,
  status,
  description: "Demo service fee",
  voidReason: status === "Voided" ? "Created in error (demo)" : undefined,
}));

const payments: CrmRecords["payments"][] = [0, 1, 6, 2, 0].map((n, i) => ({
  id: `PY-${901 + i}`,
  invoiceId: (invoices[n] as Invoice).id,
  at: at(-i * 3 - 1),
  method: pick(["Bank transfer", "Cash", "Mobile wallet"], i),
  reference: `DEMO-REF-${pad(i + 1)}`,
  amount: bdt(i === 4 ? 1000 : 5000 + i * 500),
  fee: i === 2 ? 50 : 0,
  kind: i === 4 ? "Refund" : "Payment",
  status: i === 3 ? "Pending" : "Completed",
  reconciled: i % 2 === 0,
  receiptNo: i < 3 ? `DEMO-RCT-${pad(i + 1)}` : undefined,
  reason: i === 4 ? "Partial refund (demo)" : undefined,
}));

const expenses: CrmRecords["expenses"][] = (
  ["Submitted", "Approved", "Submitted", "Rejected", "Approved"] as const
).map((status, i) => ({
  id: `EX-${951 + i}`,
  at: at(-i * 4),
  category: pick(["Office", "Marketing", "Travel", "Software"], i),
  vendor: `Demo Vendor ${pad(i + 1)}`,
  purpose: "Demo expense",
  amount: bdt(1500 + i * 700),
  evidence: i === 2 ? undefined : "demo-receipt.pdf",
  submitterId: i === 0 ? "u-owner" : "u-fin",
  approverId: status === "Submitted" ? undefined : "u-owner",
  status,
  reason: status === "Rejected" ? "Evidence unclear (demo)" : undefined,
}));

const statementLines: CrmRecords["statementLines"][] = [
  {
    id: "ST-1",
    at: at(-1),
    line: "Demo statement line 01",
    matched: "DEMO-REF-01",
    state: "Matched",
  },
  {
    id: "ST-2",
    at: at(-3),
    line: "Demo statement line 02",
    state: "Unmatched",
  },
  {
    id: "ST-3",
    at: at(-5),
    line: "Demo statement line 03",
    matched: "DEMO-REF-03",
    difference: bdt(50),
    state: "Difference",
  },
];

const user = (
  id: string,
  name: string,
  role: User["role"],
  scope: User["scope"],
  status: User["status"] = "Active",
): User => ({
  id,
  name,
  role,
  scope,
  status,
  email: `${id.replace("u-", "staff.")}@example.com`,
  mfa: status === "Active",
  lastLogin: status === "Invited" ? undefined : at(-1, 9),
  approvedBy: status === "Invited" ? undefined : "Demo Owner",
  reviewDue: role === "finance" || role === "reviewer",
});
const users = [
  user("u-owner", "Demo Owner", "owner", "All"),
  user("u-sys", "Demo Administrator", "sysadmin", "All"),
  user("u-ops", "Demo Manager", "ops", "Team"),
  user("u-c1", "Demo Counsellor A", "counsellor", "Own"),
  user("u-c2", "Demo Counsellor B", "counsellor", "Own"),
  user("u-c3", "Demo Counsellor C", "counsellor", "Own"),
  user("u-fin", "Demo Finance Officer", "finance", "All"),
  user("u-mkt", "Demo Marketer", "marketing", "Team", "Invited"),
  user("u-rev", "Demo Reviewer", "reviewer", "All"),
];

const auditPlan: [
  string,
  string,
  string,
  string,
  string,
  CrmRecords["audit"]["source"],
][] = [
  [
    "Demo Owner",
    "Changed role",
    "Demo Counsellor C",
    "Read-only reviewer",
    "Counsellor",
    "user",
  ],
  [
    "System",
    "Failed sign-in",
    "staff.c2@example.com",
    "—",
    "Blocked",
    "system",
  ],
  ["Chatbot", "Created lead", "LD-1001", "—", "New", "chatbot"],
  [
    "Demo Finance Officer",
    "Voided invoice",
    "DEMO-INV-08",
    "Issued",
    "Voided",
    "user",
  ],
  [
    "Integration",
    "Duplicate ignored",
    "demo-idem-004",
    "—",
    "Ignored",
    "integration",
  ],
  [
    "Demo Counsellor A",
    "Revealed phone",
    "LD-1005",
    "Masked",
    "Revealed",
    "user",
  ],
];
const audit: CrmRecords["audit"][] = auditPlan.map(
  ([actor, action, object, before, after, source], i) => ({
    id: `AU-${i + 1}`,
    at: at(-i, 16 - i),
    actor,
    action,
    object,
    before,
    after,
    source,
    reason: source === "user" ? "Demo reason" : undefined,
    sensitive: i === 1,
  }),
);

const notificationPlan: [
  string,
  string,
  CrmRecords["notifications"]["priority"],
][] = [
  ["New unassigned lead — open secure record", "/leads/LD-1001", "Immediate"],
  ["Appointment requested — open secure record", "/appointments", "Immediate"],
  ["Overdue high-priority task", "/tasks", "Immediate"],
  ["Integration submission failed", "/integrations", "Immediate"],
  ["Expense awaiting approval", "/finance/expenses", "Daily digest"],
  ["Knowledge records due for review", "/knowledge", "Daily digest"],
];
const notifications: CrmRecords["notifications"][] = notificationPlan.map(
  ([title, href, priority], i) => ({
    id: `NF-${i + 1}`,
    title,
    href,
    priority,
    at: at(0, 12 - i),
    read: i > 2,
  }),
);

const record = (
  id: string,
  section: string,
  title: string,
  country: string,
  status: KnowledgeRecord["status"],
  details: Record<string, string>,
): KnowledgeRecord => ({
  id,
  section,
  title,
  country,
  status,
  details,
  workflow:
    status === "Unverified"
      ? "Draft"
      : status === "Outdated"
        ? "Archived"
        : "Published",
  lastVerified:
    status === "Unverified"
      ? undefined
      : at(status === "Verified" ? -14 : -220),
  reviewer: status === "Unverified" ? undefined : "Demo Manager",
  sourceUrl: status === "Unverified" ? undefined : "https://example.com/source",
});
const knowledge = [
  record("KN-1", "Destinations", "Canada (demo record)", "Canada", "Verified", {
    Notes: "Placeholder",
  }),
  record(
    "KN-2",
    "Destinations",
    "Poland (demo record)",
    "Poland",
    "Due for review",
    { Notes: "Placeholder" },
  ),
  record("KN-3", "Universities", "Demo University A", "Canada", "Verified", {
    Location: "Demo city",
    "Official website": "https://example.com",
    "Degree levels": "Bachelor's, Master's",
  }),
  record(
    "KN-4",
    "Programmes",
    "Demo Computer Science programme",
    "Australia",
    "Unverified",
    {
      University: "Demo University B",
      "Degree level": "Master's",
      "Duration (months)": "24",
      Intakes: "Feb, Jul",
    },
  ),
  record(
    "KN-5",
    "Tuition",
    "Demo tuition range",
    "Australia",
    "Due for review",
    {
      "Minimum fee": "—",
      "Maximum fee": "—",
      "Original currency": "AUD",
      "Estimated BDT (estimate)": "—",
      "Rate date": "—",
      "Academic year": "2027",
    },
  ),
  record(
    "KN-6",
    "Scholarships",
    "Demo scholarship",
    "New Zealand",
    "Unverified",
    {
      Availability: "Not provided",
      Eligibility: "Not provided",
      Deadline: "—",
      "Academic year": "2027",
    },
  ),
  record(
    "KN-7",
    "Admission requirements",
    "Demo admission requirement",
    "Canada",
    "Outdated",
    {
      Qualification: "—",
      "Minimum CGPA / scale": "—",
      "IELTS / PTE": "—",
      Intake: "—",
    },
  ),
  record(
    "KN-8",
    "Student visa",
    "Demo student visa guide",
    "Malaysia",
    "Verified",
    { "Financial requirements": "—", Documents: "—" },
  ),
  record(
    "KN-9",
    "Work visa",
    "Demo work visa guide",
    "Poland",
    "Due for review",
    { "Eligible occupations": "—", Experience: "—" },
  ),
  record("KN-10", "Documents", "demo-handbook.pdf", "Turkey", "Unverified", {
    Topic: "General",
    Processing: "Pending",
  }),
];

const connections: CrmRecords["connections"][] = [
  "Website chatbot API",
  "WhatsApp",
  "Messenger",
  "Calendar",
  "Accounting",
  "Email",
].map((name, i) => ({
  id: `CN-${i + 1}`,
  name,
  errors: 0,
  status: "Not configured",
}));
const apiClients: CrmRecords["apiClients"][] = [
  {
    id: "KEY-1",
    name: "Demo website client",
    scopes: ["create lead", "add summary", "handoff"],
    createdAt: at(-30),
    lastUsedAt: at(-1),
    masked: "demo_••••••••7F2A",
    status: "Active",
  },
];
const results: CrmRecords["events"]["result"][] = [
  "Processed",
  "Received",
  "Failed",
  "Duplicate ignored",
  "Retrying – reported by website",
  "Processed",
];
const events: CrmRecords["events"][] = results.map((result, i) => ({
  id: `EV-${i + 1}`,
  operation: pick(["create lead", "add summary", "handoff", "search"], i),
  source: pick(["web_chat", "whatsapp", "messenger"] as const, i),
  result,
  idempotencyRef: `demo-idem-00${i + 1}`,
  leadId: pick(leads, i).id,
  at: at(0, 12 - i, 20),
  durationMs: 120 + i * 37,
  error: result === "Failed" ? "Validation failed (demo)" : undefined,
}));
const failures: CrmRecords["failures"][] = [
  {
    id: "FL-1",
    reason: "Missing consent field (demo)",
    attempts: 3,
    firstSeen: at(-2),
    lastSeen: at(0, 8),
    state: "Failed",
  },
  {
    id: "FL-2",
    reason: "Unknown destination value (demo)",
    attempts: 1,
    firstSeen: at(-1),
    lastSeen: at(-1),
    state: "Pending",
  },
];
const answers: CrmRecords["answers"][] = [
  {
    id: "AN-1",
    question: "What documents do I need?",
    answer: "It depends on the programme. A counsellor can confirm.",
  },
  {
    id: "AN-2",
    question: "Is a visa guaranteed?",
    answer: "No. Final decisions belong to government authorities.",
  },
];

const contacts: CrmRecords["contacts"][] = leads.map((l, i) => {
  // Contact 19 shares a phone number with contact 1 to demonstrate duplicate review.
  const duplicate = i === 18;
  return {
    id: l.contactId,
    fullName: duplicate ? "Demo Student 01" : l.fullName,
    phone: duplicate ? leads[0]?.phone : l.phone,
    email: l.email,
    language: i === 3 ? "bn" : "en",
    channelIdentities: [
      {
        channel: l.source,
        handle: `demo-handle-${pad(i + 1)}`,
        verified: i % 3 === 0,
      },
    ],
  };
});

export const fixtures: { [K in ResourceName]: CrmRecords[K][] } = {
  contacts,
  leads,
  studyProfiles,
  workProfiles,
  clients,
  visaTypes: structuredClone(defaultVisaTypes),
  activities,
  notes,
  tasks,
  appointments,
  cases,
  documents,
  sources,
  assessments,
  conversations,
  messages,
  handoffs,
  invoices,
  payments,
  expenses,
  statementLines,
  users,
  audit,
  notifications,
  knowledge,
  connections,
  apiClients,
  events,
  failures,
  answers,
};

/** Fixed illustrative totals. Shown as “—” unless “Demo figures” is switched on. */
export function demoSummary(show: boolean): FinanceSummary {
  const v = (n: number) => (show ? bdt(n) : null);
  return {
    received: v(100000),
    outstanding: v(45000),
    expenses: v(30000),
    refunds: v(1000),
    net: v(69000),
    forecast: v(80000),
    movement: show
      ? ["Week 1", "Week 2", "Week 3", "Week 4"].map((label, i) => ({
          label,
          received: 18000 + i * 4000,
          expenses: 6000 + (i % 2) * 3000,
        }))
      : [],
  };
}
