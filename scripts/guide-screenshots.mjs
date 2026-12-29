/**
 * Takes the pictures for the "How to use" guide from the running demonstration
 * and works out where each numbered marker goes.
 *
 *   npm run build && npm run start          (in another window, port 3100)
 *   node scripts/guide-screenshots.mjs              (every picture)
 *   npm run guide:pictures -- client inbox         (only these, by id)
 *
 * Writes public/guide/<id>.jpg and src/features/guide/shots.json. Run it again
 * whenever a screen in the guide changes. A marker whose control is not found
 * stops the run and names it, so a renamed button is noticed.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { launch } from "./cdp.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const base = process.env.CRM_URL ?? "http://localhost:3100";
const width = 1366;
const height = 800;

/**
 * find: `text` matches the start of a control's label or text, `css` a
 * selector; `up` widens to the nearest enclosing element, `index` picks
 * among several matches.
 */
const shots = [
  {
    id: "overview",
    path: "/",
    alt: "The Overview page with the menu, top bar and today's work",
    marks: [
      [{ css: "aside nav" }, "The menu. Click a part of the CRM to open it."],
      [
        { text: "Search leads" },
        "Search for any person, case or page (Ctrl + K).",
      ],
      [
        { text: "Create" },
        "Add a lead, task, appointment or bill from any page.",
      ],
      [{ text: "Text size" }, "Make the text bigger or smaller."],
      [
        { text: "Notifications" },
        "Alerts, such as a new message or a late bill.",
      ],
      [
        { text: "Needs your attention", up: "section" },
        "Start here each morning: what needs doing today.",
      ],
      [
        { text: "Today's appointments", up: "section" },
        "Today's appointments, in time order.",
      ],
      [
        { text: "How to use", css: "aside a" },
        "This guide, whenever you need it.",
      ],
    ],
  },
  {
    id: "text-size",
    path: "/",
    click: [{ text: "Text size" }],
    alt: "The text size control open below the Aa button",
    marks: [
      [{ text: "Smaller text" }, "Smaller text."],
      [{ css: "input[type=range]" }, "Or drag the slider, from 80% to 160%."],
      [{ text: "Bigger text" }, "Bigger text."],
      [{ text: "Normal size" }, "Back to the normal size."],
    ],
  },
  {
    id: "leads",
    path: "/leads",
    alt: "The lead board with its columns, filters and an overdue card",
    marks: [
      [{ text: "Add new lead" }, "Add a new enquiry."],
      [
        { text: "Board", css: "button" },
        "Switch between the board and a table.",
      ],
      [
        { css: "input[aria-label='Search the board']" },
        "Type a name or ID to find a lead.",
      ],
      [
        { text: "Owner", css: "main label" },
        "Show only one counsellor's leads.",
      ],
      [
        { text: "More filters" },
        "More filters: destination, type, source, intake.",
      ],
      [
        { css: ".card-urgent" },
        "Red card: a follow-up is overdue. Deal with these first.",
      ],
      [
        { text: "Contacted", css: "h2" },
        "Each column is a stage. Drag a card to move it on.",
      ],
    ],
  },
  {
    id: "add-lead",
    path: "/leads",
    click: [{ text: "Add new lead" }],
    alt: "The Add new lead form",
    marks: [
      [
        { text: "Full name", css: "[role=dialog] label", up: "div" },
        "Write the person's full name.",
      ],
      [
        { text: "Phone", css: "[role=dialog] label", up: "div" },
        "A phone number or an email: at least one.",
      ],
      [
        { text: "Study", css: "[role=dialog] label" },
        "What they are asking about: study, work or general.",
      ],
      [
        { text: "Source channel", css: "[role=dialog] label", up: "div" },
        "Where they heard of us.",
      ],
      [
        { text: "Consent record", css: "[role=dialog] label", up: "div" },
        "Did they agree to be contacted?",
      ],
      [
        { text: "Add lead", css: "[role=dialog] button" },
        "Save. You are warned about a possible duplicate.",
      ],
    ],
  },
  {
    id: "lead-detail",
    path: "/leads/LD-1001",
    alt: "A lead's page with its stage, actions and tabs",
    marks: [
      [{ text: "Stage", css: "main label" }, "Change the stage here."],
      [{ text: "Add task" }, "Set a follow-up with a date."],
      [{ text: "Book" }, "Book an appointment."],
      [{ text: "Add note" }, "Write a note for colleagues."],
      [
        { text: "Details", css: "main button" },
        "Details, conversations, notes and history are in these tabs.",
      ],
      [
        { text: "Convert to client" },
        "When they decide to go ahead, make them a client.",
      ],
    ],
  },
  {
    id: "client",
    path: "/clients/CL-3001",
    alt: "A client's profile with visa cases, documents and tabs",
    marks: [
      [
        { text: "Upload", css: "main button" },
        "Upload a document for this client.",
      ],
      [{ text: "New application" }, "Open another visa case."],
      [
        { text: "Student Visa", css: "main button" },
        "A visa case. Click it to see that case.",
      ],
      [
        { text: "Checklist & files (", css: "main button" },
        "Documents still needed are counted here.",
      ],
      [
        { text: "Stage", css: "main label" },
        "Move the application to its next stage.",
      ],
    ],
  },
  {
    id: "inbox",
    path: "/inbox",
    click: [{ text: "2 unreadMehedi Roy", css: "button" }],
    alt: "The Inbox with a WhatsApp conversation open",
    marks: [
      [
        { text: "Mehedi Roy", css: "main li button" },
        "Conversations. Click one to open it.",
      ],
      [{ text: "Take over" }, "Stop the chatbot answering this person."],
      [{ css: "textarea#composer" }, "Write your reply here."],
      [
        { text: "Internal note", css: "button" },
        "Tick for a note only staff can see.",
      ],
      [
        { text: "Send via", css: "button" },
        "Send. Under the message you will see sent, delivered, read or failed.",
      ],
      [
        { text: "Handoffs", css: "main nav a" },
        "People who asked for a staff member.",
      ],
    ],
  },
  {
    id: "tasks",
    path: "/tasks",
    alt: "The task list with its tabs and actions",
    marks: [
      [{ text: "New follow-up" }, "Add a follow-up."],
      [{ text: "Overdue (" }, "Late tasks. Do these first."],
      [{ text: "Calendar", css: "main button" }, "See tasks on a calendar."],
      [{ text: "Record result" }, "Say what happened, then the task is done."],
      [
        { text: "Appointments", css: "main nav a" },
        "Appointments are in the next tab.",
      ],
    ],
  },
  {
    id: "appointments",
    path: "/appointments",
    alt: "The appointment calendar for this week",
    marks: [
      [{ text: "Book appointment" }, "Book a new appointment."],
      [{ text: "Week", css: "main button" }, "Show a day, a week or a month."],
      [
        { text: "10:00 AM", css: "main button" },
        "Click an appointment to confirm, move it, or mark it attended or no-show.",
      ],
      [
        { text: "Counsellor", css: "main label" },
        "Show one counsellor's diary.",
      ],
    ],
  },
  {
    id: "money",
    path: "/finance",
    alt: "The Money summary with its tabs and figures",
    marks: [
      [
        { text: "Summary", css: "main nav a" },
        "Money pages are tabs: summary, bills, payments, spending.",
      ],
      [{ text: "Date range", css: "main label" }, "Choose the period."],
      [{ text: "Bank check" }, "Match payments to the bank statement."],
      [
        { text: "Still to be paid", css: "main a" },
        "Click a figure to see the records behind it.",
      ],
      [
        { text: "What do these words mean", css: "summary" },
        "Plain meanings of the money words.",
      ],
    ],
  },
  {
    id: "bills",
    path: "/finance/invoices",
    alt: "The list of bills and receipts",
    marks: [
      [{ text: "New bill" }, "Make a new bill."],
      [{ text: "Late", css: "main button" }, "Bills past their pay-by date."],
      [
        { text: "Search bills", css: "main label" },
        "Find a bill by number or client.",
      ],
      [
        { text: "INV-2026-0001" },
        "Open a bill to record a payment or print a receipt.",
      ],
    ],
  },
  {
    id: "spending",
    path: "/finance/expenses",
    alt: "The office spending list",
    marks: [
      [{ text: "Add spending" }, "Record a cost, with its proof of payment."],
      [
        { text: "Status", css: "main label" },
        "Show what is waiting for approval.",
      ],
      [
        { text: "Pixel Reach Agency", css: "main button" },
        "Open an item to approve or reject it (not your own).",
      ],
    ],
  },
  {
    id: "reports",
    path: "/reports",
    alt: "The Reports page with its jump links and filters",
    marks: [
      [{ text: "Source and channel", css: "main a" }, "Jump to a report."],
      [
        { text: "Date range", css: "main label" },
        "Every report follows these filters.",
      ],
      [
        { text: "Source and channel", css: "main h2" },
        "Each report has a chart and a table.",
      ],
    ],
  },
  {
    id: "team",
    path: "/admin/team",
    alt: "Team & access with the staff list",
    marks: [
      [{ text: "Invite staff" }, "Invite a new staff member."],
      [{ text: "Roles and permissions" }, "What each role can do."],
      [
        { text: "Imran Kabir", css: "main button" },
        "Click a person to change their role or suspend them.",
      ],
      [
        { text: "Configuration", css: "main nav a" },
        "Settings & admin pages are tabs.",
      ],
    ],
  },
  {
    id: "configuration",
    path: "/admin/configuration",
    alt: "Configuration, Role access, with a choice for each role and area",
    marks: [
      [
        { text: "Role access", css: "[role=tab]" },
        "Role access: what each role may open.",
      ],
      [
        { css: "select[aria-label='Leads, Counsellor']" },
        "Choose Full, Limited or No access.",
      ],
      [
        { text: "Save changes" },
        "Save, with a reason. It applies straight away.",
      ],
      [{ text: "Back to defaults" }, "Undo every change."],
      [
        { text: "Connections & keys", css: "[role=tab]" },
        "Which services are set up, and what each needs.",
      ],
    ],
  },
  {
    id: "connections",
    path: "/admin/configuration",
    click: [{ text: "Connections & keys", css: "[role=tab]" }],
    alt: "Configuration, Connections & keys, with a card for each service",
    marks: [
      [
        { text: "Keys and passwords are", css: "main div" },
        "Keys are set on the server, never typed here.",
      ],
      [
        { text: "Database", css: "main h2, main h3", up: "section" },
        "Each service: whether it is set up, its settings, and where to get them.",
      ],
    ],
  },
];

/* Runs in the page: finds a control and returns where it is. */
const finder = `(q) => {
  const norm = (s) => (s || "").replace(/\\s+/g, " ").trim();
  const shown = (e) => {
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
  };
  let els = [...document.querySelectorAll(q.css || "button,a,[role=tab],label,input,select,textarea,h1,h2,h3,summary")].filter(shown);
  if (q.text) {
    els = els
      .filter((e) => norm(e.getAttribute("aria-label") || e.textContent).startsWith(q.text))
      .sort((a, b) => norm(a.textContent).length - norm(b.textContent).length);
  }
  let el = els[q.index || 0];
  if (!el) return null;
  if (q.up) el = el.closest(q.up) || el;
  const r = el.getBoundingClientRect();
  return { x: r.left, y: Math.max(0, r.top), w: r.width, h: Math.min(r.bottom, innerHeight) - Math.max(0, r.top) };
}`;

const settle = `new Promise((done) => {
  const start = Date.now();
  const check = () =>
    (document.querySelectorAll("[class*=animate-pulse]").length === 0 &&
      (document.querySelector("main")?.innerText.length ?? 0) > 60) ||
    Date.now() - start > 10000
      ? setTimeout(done, 500)
      : setTimeout(check, 150);
  check();
})`;

const press = (q) => `(() => {
  const r = (${finder})(${JSON.stringify(q)});
  if (!r) return false;
  const el = document.elementFromPoint(r.x + r.w / 2, r.y + r.h / 2);
  for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"])
    el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window, button: 0 }));
  return true;
})()`;

const pct = (n, of) => Math.round((n / of) * 1000) / 10;

const out = join(root, "public", "guide");
const data = join(root, "src", "features", "guide", "shots.json");
mkdirSync(out, { recursive: true });
// Named ids retake only those pictures and keep the others as they are.
const only = process.argv.slice(2);
const unknown = only.filter((id) => !shots.some((s) => s.id === id));
if (unknown.length) throw new Error(`No such picture: ${unknown.join(", ")}`);
const result =
  only.length && existsSync(data) ? JSON.parse(readFileSync(data, "utf8")) : {};
const browser = await launch({ width, height });
try {
  await browser.goto(`${base}/`);
  await browser.evaluate(
    `localStorage.setItem("ice-crm-demo", JSON.stringify({ role: "owner", theme: "light", textSize: 100, collapsed: false })); true`,
  );
  for (const shot of shots.filter((s) => !only.length || only.includes(s.id))) {
    await browser.goto(base + shot.path);
    await browser.evaluate(settle);
    for (const q of shot.click ?? []) {
      if (!(await browser.evaluate(press(q))))
        throw new Error(`${shot.id}: could not click ${JSON.stringify(q)}`);
      await browser.sleep(900);
    }
    const marks = [];
    for (const [q, label] of shot.marks) {
      const r = await browser.evaluate(`(${finder})(${JSON.stringify(q)})`);
      if (!r)
        throw new Error(`${shot.id}: marker not found ${JSON.stringify(q)}`);
      marks.push({
        x: pct(r.x, width),
        y: pct(r.y, height),
        w: pct(r.w, width),
        h: pct(r.h, height),
        label,
      });
    }
    // Moves the pointer away so no hover state is captured.
    await browser.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x: width - 2,
      y: height - 2,
    });
    await browser.sleep(250);
    const { data } = await browser.send("Page.captureScreenshot", {
      format: "jpeg",
      quality: 78,
    });
    writeFileSync(join(out, `${shot.id}.jpg`), Buffer.from(data, "base64"));
    result[shot.id] = {
      src: `/guide/${shot.id}.jpg`,
      width,
      height,
      alt: shot.alt,
      marks,
    };
    console.log(`${shot.id}: ${marks.length} markers`);
  }
} finally {
  await browser.close();
}
const ordered = Object.fromEntries(
  shots.filter((s) => result[s.id]).map((s) => [s.id, result[s.id]]),
);
writeFileSync(data, `${JSON.stringify(ordered, null, 2)}\n`);
console.log("done");
