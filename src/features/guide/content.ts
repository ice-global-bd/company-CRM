/**
 * The "How to use" guide. Plain words, one task per topic. When a screen
 * changes, change its topic here too.
 */
import type { RoleId } from "@/data/types";

export interface GuideTopic {
  id: string;
  group: string;
  title: string;
  /** Roles that do this. Empty means everyone. */
  who: RoleId[];
  summary: string;
  steps?: string[];
  notes?: string[];
  link?: { href: string; label: string };
  /** A picture from shots.json, with numbered markers. */
  shot?: string;
}

const managers: RoleId[] = ["owner", "ops"];
const leadWorkers: RoleId[] = ["owner", "ops", "counsellor"];
const money: RoleId[] = ["owner", "finance"];
const admins: RoleId[] = ["owner", "sysadmin"];

export const guideGroups = [
  "Getting started",
  "Leads",
  "Clients and visa cases",
  "Daily work",
  "Money",
  "Reports",
  "Team and configuration",
  "Connecting outside services",
  "Keeping it running",
  "When something goes wrong",
] as const;

export const guideTopics: GuideTopic[] = [
  // --- Getting started ---------------------------------------------------------
  {
    id: "sign-in",
    group: "Getting started",
    title: "Signing in for the first time",
    who: [],
    summary: "Each person has their own account. Never share a password.",
    steps: [
      "Open the invitation link your manager sent you. It works once.",
      "Choose a password of at least 12 characters.",
      "Sign in with your work email and that password.",
      "Recommended: open your profile and switch on the second code from a phone app.",
    ],
    notes: [
      "Forgot your password? Ask the owner or system administrator for a reset link.",
    ],
  },
  {
    id: "find-your-way",
    shot: "overview",
    group: "Getting started",
    title: "Finding your way around",
    who: [],
    summary:
      "The menu on the left (or at the bottom on a phone) has a few sections. Some sections have tabs along the top of the page.",
    steps: [
      "Click a menu item to open its section, for example Money.",
      "Use the tabs at the top of the page to move inside it, for example Bills & receipts or Payments.",
      "Press Ctrl + K (Cmd + K on a Mac), or click the search bar, to find any person, case or page by name.",
      "Use the Create button (the round + button on a phone) to add a lead, task, appointment or bill from anywhere.",
      "The bell shows notifications, such as a new message or a late bill.",
      "Numbers next to menu items are things waiting for you.",
    ],
    notes: [
      "You only see the parts of the CRM your role needs. If something is missing, ask the owner.",
    ],
  },
  {
    id: "text-size",
    shot: "text-size",
    group: "Getting started",
    title: "Making the text bigger, or switching to dark mode",
    who: [],
    summary: "Both are remembered on the device you use.",
    steps: [
      "Click the Aa button in the top bar (on a phone: More, then Appearance).",
      "Use + and −, or drag the slider, from 80% to 160%.",
      "Click Normal size to go back.",
      "The moon or sun button next to it switches dark mode on or off.",
    ],
  },
  {
    id: "profile",
    group: "Getting started",
    title: "Your profile, password and second code",
    who: [],
    summary: "Open the menu under your name at the top right, then Profile.",
    steps: [
      "Click Add photo, or drag a picture onto the page, to show it to colleagues. Use a JPG or PNG; the middle of the picture is used.",
      "Change your password there.",
      "Switch on the second code: scan the picture with an authenticator app, then type the six-digit code.",
      "Active sessions shows where you are signed in. If a phone or laptop is lost, tell an administrator straight away.",
    ],
    link: { href: "/profile", label: "Open your profile" },
  },
  {
    id: "roles",
    group: "Getting started",
    title: "What each role can do",
    who: [],
    summary:
      "Each staff account has one role. The role decides which areas it can open.",
    notes: [
      "Owner: everything, including role access and money.",
      "System administrator: team accounts, settings, connections. No client records.",
      "Operations manager: all leads, clients, inbox and tasks; assigns work.",
      "Counsellor: their own leads and clients, plus unassigned ones.",
      "Finance officer: bills, payments, office spending, money reports.",
      "Marketing / content: figures without names, chatbot and knowledge base.",
      "Read-only reviewer: can look at reports, money records and the audit log, but not change them.",
      "The owner can change these on Configuration, Role access.",
    ],
  },

  // --- Leads -------------------------------------------------------------------
  {
    id: "add-lead",
    shot: "add-lead",
    group: "Leads",
    title: "Adding a new lead",
    who: leadWorkers,
    summary:
      "A lead is anyone who has asked about our services but is not a client yet.",
    steps: [
      "Click Add new lead on the Leads page, or Create, then Lead.",
      "Fill in the name and at least a phone number or email.",
      "Choose the enquiry type (study, work or general) and where they heard of us.",
      "Record whether they agreed to be contacted (consent).",
      "Save. The CRM warns you if the same phone or email already exists.",
    ],
    notes: [
      "Website, WhatsApp, Messenger and Instagram enquiries are added automatically once those are connected.",
    ],
    link: { href: "/leads", label: "Open Leads" },
  },
  {
    id: "lead-board",
    shot: "leads",
    group: "Leads",
    title: "Working the lead board",
    who: leadWorkers,
    summary: "Each column is a stage, from New to Won or Lost.",
    steps: [
      "Drag a card to the next column when the lead moves on (on a phone: open the card and change the stage).",
      "Red cards are overdue: a follow-up date has passed. Deal with these first.",
      "Click a card to see the details, notes, history and tasks.",
      "Use Table for a list you can sort, and More filters for destination, type, source and intake.",
      "Choosing Lost asks for a reason, so reports can show why leads are lost.",
    ],
  },
  {
    id: "assign-lead",
    group: "Leads",
    title: "Assigning a lead to a counsellor",
    who: managers,
    summary: "Unassigned leads are counted on the Overview and in the menu.",
    steps: [
      "Open the lead.",
      "Choose the counsellor in Owner.",
      "Save. The counsellor now sees it as their own.",
    ],
  },
  {
    id: "follow-up",
    shot: "lead-detail",
    group: "Leads",
    title: "Setting a follow-up",
    who: leadWorkers,
    summary: "A follow-up is a dated reminder to contact someone.",
    steps: [
      "Open the lead and click Add task (or Create, then Task).",
      "Pick the date, the method (call, WhatsApp, email) and what to do.",
      "When done, mark it Done and add a short note about what happened.",
    ],
    link: { href: "/tasks", label: "Open Tasks & appointments" },
  },
  {
    id: "convert",
    shot: "lead-detail",
    group: "Leads",
    title: "Turning a lead into a client",
    who: leadWorkers,
    summary: "Do this when the person decides to use our service.",
    steps: [
      "Open the lead and choose Convert to client (or move the card to Won).",
      "Check the details that are carried across, then choose the visa category.",
      "Save. The person now appears under Clients with a visa case ready to work on.",
    ],
    notes: [
      "Nothing is typed twice: notes, history and documents come with them.",
    ],
  },

  // --- Clients and visa cases --------------------------------------------------
  {
    id: "client-profile",
    shot: "client",
    group: "Clients and visa cases",
    title: "Using a client's profile",
    who: leadWorkers,
    summary: "Everything about one client is on one page, in tabs.",
    steps: [
      "Open Clients and click a name.",
      "Tabs show visa cases, documents, tasks, money, messages and history.",
      "Red alerts at the top show what is urgent, such as a missing document near a deadline.",
    ],
    link: { href: "/clients", label: "Open Clients" },
  },
  {
    id: "visa-case",
    shot: "client",
    group: "Clients and visa cases",
    title: "Opening and updating a visa case",
    who: leadWorkers,
    summary:
      "A client can have more than one case, for example a student visa and later a work visa.",
    steps: [
      "On the client's profile, click New application.",
      "Choose the category and country. The document checklist for that category is added.",
      "Move the case through its stages as the application progresses, and add deadlines.",
    ],
  },
  {
    id: "documents",
    group: "Clients and visa cases",
    title: "Uploading and checking documents",
    who: leadWorkers,
    summary: "PDF, JPG, PNG and Word (DOCX) files up to 10 MB.",
    steps: [
      "Open the client and click Upload (or upload against a checklist item on the Checklist & files tab).",
      "Choose a Category such as Personal, University or Payment, so everyone can see what the file is for.",
      "If none fits, choose + New category… at the bottom of the list, type a name and click Add. Everyone can pick it after that.",
      "To change a category later, open the document, click Edit details and pick or type another.",
      "To replace a file, use Replace: the earlier version is kept.",
      "A reviewer marks each document Approved, Needs correction or Rejected, with a comment.",
      "Every time someone opens or downloads a file, it is recorded.",
    ],
    notes: [
      "Photos and files sent on WhatsApp, Messenger or Instagram are added automatically.",
    ],
  },
  {
    id: "download-all",
    group: "Clients and visa cases",
    title: "Downloading all of a client's files at once",
    who: leadWorkers,
    summary: "One zip file, with a folder for each category.",
    steps: [
      "Open the client and go to the Checklist & files tab.",
      "Click Download all as zip. The zip is named after the client and has a folder per category, such as University or Payment.",
      "To pick files from several clients, go to Clients → All client files, tick the files you want and click Download as zip.",
    ],
    notes: [
      "Only the latest version of each document is included.",
      "Each file in the zip is recorded as downloaded, as with single downloads.",
    ],
    link: { href: "/documents", label: "Open All client files" },
  },
  {
    id: "client-portal",
    group: "Clients and visa cases",
    title: "Letting a client follow their progress online",
    who: leadWorkers,
    summary:
      "Clients sign in to see each step of their application, so they worry less.",
    steps: [
      "Open the client and go to the Client portal tab.",
      "Click Give portal access, check the client's email and click Create link.",
      "Copy the link and send it to the client privately, for example on WhatsApp. It works once, for 7 days.",
      "The client opens it, chooses a password and sees their progress. Later they sign in at the address shown under the link.",
      "Under What the client sees you get exactly their page; switch between Phone and Computer.",
      "Forgotten password: click New password link and send the new link. To stop access, click Turn off access.",
    ],
    notes: [
      "The client sees only the steps of each application, the dates, their counsellor's name and a short explanation of the current step. No notes, documents, payments or staff comments.",
      "The page changes as soon as you move an application to another stage, so keep stages up to date.",
    ],
  },
  {
    id: "website-bookings",
    group: "Daily work",
    title: "Consultations booked on the website",
    who: leadWorkers,
    summary: "They appear in Appointments by themselves, once the website is connected.",
    steps: [
      "A booking made on the website appears under Appointments, and the visitor becomes a lead (or joins their existing record).",
      "Open it to see the website reference and the visitor's message.",
      "To confirm, move or cancel it, use the website admin: the change then appears here and the visitor is emailed.",
    ],
    notes: [
      "Each consultant needs the same email address on the website and in the CRM. Otherwise the booking goes to the owner to reassign.",
    ],
    link: { href: "/appointments", label: "Open Appointments" },
  },
  {
    id: "requirements",
    group: "Clients and visa cases",
    title: "Changing a visa category's document checklist",
    who: managers,
    summary: "The checklist is used for every new case of that category.",
    steps: [
      "Open Settings & admin, then Visa requirements.",
      "Pick the category, then add, rename or remove items, and mark which are required.",
    ],
    link: { href: "/clients/requirements", label: "Open Visa requirements" },
  },

  // --- Daily work --------------------------------------------------------------
  {
    id: "inbox",
    shot: "inbox",
    group: "Daily work",
    title: "Answering messages in the Inbox",
    who: leadWorkers,
    summary:
      "Website chat, WhatsApp, Messenger and Instagram conversations, in one list.",
    steps: [
      "Open Inbox. Conversations waiting for a reply are marked.",
      "Click one, type your reply and click Send via WhatsApp (or the channel shown). It goes out from the number or page shown after via.",
      "Choose Internal note above the reply box to write something only staff can see.",
      "Under the message you can see sent, delivered, read or failed.",
    ],
    notes: [
      "WhatsApp, Messenger and Instagram only allow free replies within 24 hours of the person's last message. After that the reply is saved but not sent, and the screen explains why.",
      "Take over stops the chatbot answering in that conversation.",
      "You see the conversations on the WhatsApp numbers, Facebook pages and Instagram accounts you are given. Ask the owner if one is missing.",
    ],
    link: { href: "/inbox", label: "Open Inbox" },
  },
  {
    id: "handoffs",
    group: "Daily work",
    title: "Handoffs: when someone asks for a person",
    who: leadWorkers,
    summary:
      "The chatbot creates a handoff when a visitor wants to talk to staff.",
    steps: [
      "Open Inbox, then the Handoffs tab.",
      "Claim one so others know you are on it.",
      "Contact the person, then mark it Contacted and finally Resolved.",
    ],
  },
  {
    id: "tasks",
    shot: "tasks",
    group: "Daily work",
    title: "Your task list",
    who: [],
    summary: "Everything you have to do, with the late ones first.",
    steps: [
      "Open Tasks & appointments.",
      "Click Record result to say what happened; the task is then done.",
      "Use the tabs Due today, Overdue and Waiting for client to see what is left.",
      "Change the date if it has to move; the change is recorded.",
    ],
  },
  {
    id: "appointments",
    shot: "appointments",
    group: "Daily work",
    title: "Booking an appointment",
    who: leadWorkers,
    summary: "Consultations, document reviews and other meetings.",
    steps: [
      "Click Book appointment on the Appointments tab (or Create, then Appointment).",
      "Choose the person, counsellor, date, time and how you will meet.",
      "The CRM warns if the counsellor is already booked at that time.",
      "Afterwards mark it Attended or No-show.",
    ],
  },

  // --- Money -------------------------------------------------------------------
  {
    id: "money-words",
    shot: "money",
    group: "Money",
    title: "The words used on the money pages",
    who: money,
    summary:
      'Each money page has a "What do these words mean?" list. Bill means invoice, Still to be paid means outstanding, Office spending means expenses.',
    link: { href: "/finance", label: "Open Money" },
  },
  {
    id: "bill",
    shot: "bills",
    group: "Money",
    title: "Making a bill and taking payment",
    who: money,
    summary: "A bill asks a client to pay. A receipt proves they paid.",
    steps: [
      "Create, then Bill (or Money, Bills & receipts, New bill).",
      "Choose the client and case, add the items and the date to pay by.",
      "Finalise bill: it gets a number and can no longer be edited.",
      "When money arrives, record the payment, then confirm it once it is in the bank.",
      "The bill shows Partly paid or Paid in full by itself.",
    ],
  },
  {
    id: "mistakes",
    group: "Money",
    title: "Fixing a money mistake",
    who: money,
    summary:
      "Money records are never deleted. A mistake is fixed by adding a correction.",
    steps: [
      "Wrong payment: open it and choose Undo a mistake, with a reason.",
      "Money given back: choose Return money and enter the amount.",
      "Wrong bill with nothing paid: Cancel the bill and type CANCEL to confirm. It stays on record as Cancelled.",
    ],
  },
  {
    id: "spending",
    shot: "spending",
    group: "Money",
    title: "Recording and approving office spending",
    who: money,
    summary: "Rent, advertising and other costs.",
    steps: [
      "Money, Office spending, Add spending. Attach the proof of payment.",
      "Someone else approves it. Nobody can approve their own spending.",
    ],
  },
  {
    id: "bank-check",
    group: "Money",
    title: "Checking payments against the bank statement",
    who: money,
    summary: "Confirms each payment really reached the bank.",
    steps: [
      "Money, Summary, Bank check.",
      "Match each statement line with a payment. Lines that do not match are shown.",
    ],
  },

  // --- Reports -----------------------------------------------------------------
  {
    id: "reports",
    shot: "reports",
    group: "Reports",
    title: "Reading the reports",
    who: [],
    summary: "All reports you may see are on one page, one after another.",
    steps: [
      "Open Reports and use the links at the top to jump to a report.",
      "Change the date range and destination filters; every report follows them.",
      "Export to a spreadsheet is not built yet; the button says so.",
    ],
    notes: ["A dash (—) means there is not enough data yet, not zero."],
    link: { href: "/reports", label: "Open Reports" },
  },

  // --- Team and configuration --------------------------------------------------
  {
    id: "invite",
    shot: "team",
    group: "Team and configuration",
    title: "Adding a new staff member",
    who: admins,
    summary: "Staff join by invitation; you never set their password.",
    steps: [
      "Settings & admin, Team & access, Invite staff.",
      "Enter their name, work email and role.",
      "Copy the invitation link and send it to them privately. It works once.",
    ],
    link: { href: "/admin/team", label: "Open Team & access" },
  },
  {
    id: "leaver",
    group: "Team and configuration",
    title: "Changing a role, or when someone leaves",
    who: admins,
    summary:
      "Accounts are suspended, never deleted, so history stays complete.",
    steps: [
      "Open the person in Team & access.",
      "Change their role, or choose Suspend. Give a reason; it is recorded.",
      "When someone leaves, suspend them the same day and reassign their leads and tasks.",
    ],
  },
  {
    id: "role-access",
    shot: "configuration",
    group: "Team and configuration",
    title: "Changing what a role can open",
    who: ["owner"],
    summary:
      "Only the owner can do this. It applies to everyone with that role.",
    steps: [
      "Settings & admin, Configuration, Role access.",
      "Change a cell to Full, Limited or No access. Changed cells turn yellow and show the default.",
      "Save changes and give a reason. It applies straight away and is recorded in the audit log.",
      "Back to defaults undoes all changes.",
    ],
    notes: [
      "Cells with a lock cannot change, so the owner can never be locked out.",
    ],
    link: { href: "/admin/configuration", label: "Open Configuration" },
  },
  {
    id: "business-settings",
    group: "Team and configuration",
    title: "Changing lists, hours and templates",
    who: admins,
    summary:
      "Lead stages, destinations, services, business hours, message templates, consent wording.",
    steps: ["Settings & admin, Settings, then the tab you need."],
    notes: ["Some settings pages do not save yet and say so on screen."],
    link: { href: "/admin/settings", label: "Open Settings" },
  },
  {
    id: "chatbot",
    group: "Team and configuration",
    title: "The chatbot and the knowledge base",
    who: ["owner", "sysadmin", "marketing", "ops"],
    summary:
      "The chatbot may only use facts from the knowledge base that have a source and a checked date.",
    steps: [
      "Knowledge base: add a fact with its official source link, then mark it Verified.",
      "Facts past their review date are counted in the menu; check them again.",
      "Chatbot settings: tone, when to hand over to a person, and topics it must not answer.",
    ],
  },
  {
    id: "audit",
    group: "Team and configuration",
    title: "Seeing who changed what",
    who: ["owner", "sysadmin", "ops", "finance", "reviewer"],
    summary:
      "The audit log records sign-ins, access changes, money actions and settings.",
    steps: ["Settings & admin, Audit log. Filter by person, area or date."],
    link: { href: "/admin/audit", label: "Open the audit log" },
  },
  {
    id: "website-keys",
    group: "Team and configuration",
    title: "Giving the website a key",
    who: admins,
    summary:
      "The public website and chatbot need a key to send enquiries into the CRM.",
    steps: [
      "Configuration, Website API keys, New API client.",
      "Tick only what the website needs, for example create leads.",
      "Copy the key straight away (it is shown once) and give it to the web developer privately.",
      "If a key may have leaked, Rotate it: a new key is made and the old one stops working.",
    ],
  },

  // --- Connecting outside services ---------------------------------------------
  {
    id: "connections",
    shot: "connections",
    group: "Connecting outside services",
    title: "Where keys and passwords for services go",
    who: admins,
    summary:
      "They are never typed into the CRM. They go into the server's settings, so they are not stored in the database or shown in a browser.",
    steps: [
      "On Render: open the backend service, then Environment, and add each setting by its exact name.",
      "On a computer: put them in backend/.env (never commit this file).",
      "Restart the server.",
      "Open Configuration, Connections & keys: each service shows Set up, Partly set up or Not set up.",
    ],
    notes: [
      "Every setting is listed with an explanation in backend/.env.example.",
    ],
  },
  {
    id: "meta",
    group: "Connecting outside services",
    title: "Connecting WhatsApp, Messenger and Instagram",
    who: admins,
    summary:
      "Receiving messages and replying within 24 hours is free; Meta charges for templates, which are not built.",
    steps: [
      "Create a Meta Business account and a developer app; add WhatsApp, Messenger and Instagram messaging.",
      "Make a permanent System User token with the whatsapp_business_messaging and pages_messaging permissions.",
      "Open Configuration, Messaging channels. Click Enter app values and type the app secret and a verify token (any long text you invent).",
      "In Meta's webhook settings paste the webhook address shown there and the same verify token.",
      "Click Add WhatsApp number, Add Facebook page or Add Instagram account: a name, Meta's ID for it and the access key. It is checked with Meta before it is saved.",
      "For Instagram: use a professional account linked to a Facebook Page, and in the Instagram app open Settings, Messages and story replies, Message controls, and turn on Allow access to messages.",
      "Tick the staff who use it. Add as many numbers and pages as you have.",
      "Send a test message to the number or page and check it appears in the Inbox.",
    ],
    notes: [
      "The server must be online with https first; Meta cannot reach a computer at the office.",
      "Keys are stored encrypted and never shown again; only their last four characters are. To change one, use Replace key.",
    ],
  },
  {
    id: "ai-replies",
    group: "Connecting outside services",
    title: "AI replies when the office is closed",
    who: admins,
    summary: "The AI answers customers at night; a person can take over at any time.",
    steps: [
      "Open Configuration, AI replies. Choose the provider (Claude or Gemini), paste the API key and switch the AI on. Save. The key is checked at once.",
      "Check the office days and hours. With 'Only when the office is closed' the AI never answers during the day, so it costs nothing then.",
      "Set the limits: most AI answers per conversation per day, and in total per day. These cap the cost.",
      "Write the office-closed message. It is the free fixed reply used when the AI cannot answer.",
      "In the Inbox, a conversation shows whether the AI or a person is answering.",
    ],
    notes: [
      "When any person replies, from the Inbox or from the Facebook or Instagram app, the AI stops in that conversation. Click Return to AI to give it back, or it returns by itself after the quiet time you set.",
      "If the AI account runs out of credit, or the key stops working, the AI stops by itself, you get an alert, and the Inbox shows a notice. Customers who write at night get your fixed message, which costs nothing, and staff reply in the morning. Add credit with the provider, then open AI replies and click Try again.",
      "The AI answers only from the verified facts in the Knowledge base. It never promises a visa, never asks for documents or payments, and hands over to a person when the customer asks for one or has a complaint.",
      "Each AI answer is labelled, and the conversation still needs a counsellor's follow-up.",
    ],
    link: { href: "/admin/configuration#ai", label: "Open AI replies" },
  },
  {
    id: "channel-staff",
    group: "Connecting outside services",
    title: "Choosing who uses each number, page or Instagram account",
    who: admins,
    summary:
      "Each counsellor sees and answers only the conversations on their own numbers and pages.",
    steps: [
      "Open Configuration, Messaging channels.",
      "Next to the number or page, click Choose staff, tick the people and click Save.",
      "One person can have several numbers, and several people can share one number.",
      "Someone you untick stops seeing that number's conversations at once.",
      "To stop a number for a while, click Pause; new messages to it are not saved and replies are not sent. Turn on starts it again.",
    ],
    notes: [
      "The owner and operations always see every conversation. A number with nobody ticked is seen only by them.",
      "A new message alerts the staff on that number, or the owner and operations if nobody is on it.",
    ],
    link: {
      href: "/admin/configuration#channels",
      label: "Open Messaging channels",
    },
  },
  {
    id: "database",
    group: "Connecting outside services",
    title: "Database and file storage (Supabase)",
    who: admins,
    summary: "Needed before real client information is entered.",
    steps: [
      "Create a Supabase project and a private storage bucket named crm-documents.",
      "Set DATABASE_URL, SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the server.",
      "Set JWT_SECRET and ENCRYPTION_KEY to two different long random texts.",
      "Restart. The database tables are created automatically.",
      "Create the owner account once with: npm run owner:create (in backend).",
    ],
  },

  // --- Keeping it running ------------------------------------------------------
  {
    id: "weekly-checks",
    group: "Keeping it running",
    title: "Weekly checks",
    who: admins,
    summary: "Ten minutes a week keeps problems small.",
    steps: [
      "Configuration, Connections & keys: everything you use says Set up.",
      "Integrations & logs, Failures: nothing left Failed.",
      "Team & access: no one who has left is still Active; review flagged accounts.",
      "Knowledge base: no facts overdue for review.",
      "Audit log: look over role and access changes.",
    ],
  },
  {
    id: "backups",
    group: "Keeping it running",
    title: "Backups",
    who: admins,
    summary: "The database and files live in Supabase.",
    steps: [
      "Check Supabase's backup settings for the plan in use. The free plan's backups are limited; consider a paid plan or a regular export before going live.",
      "Keep a copy of every server setting in a password manager, not in a document or chat.",
    ],
  },
  {
    id: "updates",
    group: "Keeping it running",
    title: "How changes to the CRM are released",
    who: ["owner", "sysadmin"],
    summary:
      "Changes are made on the beta version first, checked, then merged into main.",
    steps: [
      "The developer pushes changes to the beta branch on GitHub.",
      "The owner checks them (on a test copy or the demonstration).",
      "The owner merges beta into main; the live site is deployed from main.",
      "If something breaks, the previous version on main can be restored.",
    ],
    notes: [
      "Technical details for developers: docs/maintenance-guide.md in the project.",
    ],
  },
  {
    id: "rotate",
    group: "Keeping it running",
    title: "If a key or password may have leaked",
    who: admins,
    summary: "Replace it at the service, then on the server.",
    steps: [
      "Make a new key at the service (Meta, Supabase…) and cancel the old one.",
      "Put the new value in the server settings and restart.",
      "For website keys use Rotate on Configuration, Website API keys.",
      "Changing JWT_SECRET signs everyone out, which is useful if a session may be stolen.",
    ],
  },

  // --- When something goes wrong -----------------------------------------------
  {
    id: "no-access",
    group: "When something goes wrong",
    title: '"You do not have access to this page"',
    who: [],
    summary: "Your role cannot open that area.",
    steps: [
      "Ask the owner. They can change your role, or what your role may open.",
    ],
  },
  {
    id: "not-sent",
    group: "When something goes wrong",
    title: 'A reply says "not sent"',
    who: leadWorkers,
    summary: "The yellow notice above the messages says why.",
    notes: [
      "Over 24 hours since their last message: wait for them to write again, or call them.",
      "Channel not connected: ask an administrator to check Configuration, Connections & keys.",
      "Access token rejected: the owner must renew the Meta token.",
    ],
  },
  {
    id: "upload-fails",
    group: "When something goes wrong",
    title: "A file will not upload",
    who: leadWorkers,
    summary:
      "Only PDF, JPG, PNG and DOCX up to 10 MB are accepted, and the file is checked inside.",
    notes: [
      "Photo from an iPhone (HEIC)? Change the camera setting to Most compatible, or take a screenshot.",
      "Too big? Scan at a lower quality or split the file.",
    ],
  },
  {
    id: "cannot-sign-in",
    group: "When something goes wrong",
    title: "Cannot sign in",
    who: [],
    summary:
      "After several wrong passwords the account waits a while before trying again.",
    notes: [
      "Wait 15 minutes, or ask an administrator for a reset link.",
      "Lost the phone with your second code? An administrator can reset your access.",
    ],
  },
  {
    id: "server-down",
    group: "When something goes wrong",
    title: "Pages will not load or say the server cannot be reached",
    who: admins,
    summary: "Check the server before anything else.",
    steps: [
      "Configuration, System, Check the server now.",
      "On the free Render plan the server sleeps when idle; the first page can take up to a minute.",
      "Look at the server log on Render for the error.",
      "If the database is unreachable, check Supabase's status page and the DATABASE_URL setting.",
    ],
  },
];
