import {
  BarChart3,
  BookOpen,
  BookOpenCheck,
  Bot,
  CalendarDays,
  CreditCard,
  FileText,
  FolderOpen,
  Handshake,
  Home,
  ListChecks,
  type LucideIcon,
  MessageSquare,
  PieChart,
  Plug,
  ReceiptText,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  SquareCheckBig,
  UserCheck,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";
import type { ModuleKey } from "./roles";

export type BadgeKey =
  | "unassigned"
  | "clientAlerts"
  | "unread"
  | "handoffs"
  | "overdueTasks"
  | "todayAppointments"
  | "overdueInvoices"
  | "unreconciled"
  | "awaitingApproval"
  | "reviewDue"
  | "failures"
  | "pendingAccess";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  module: ModuleKey;
  badge?: BadgeKey;
}

const item = (
  label: string,
  href: string,
  icon: LucideIcon,
  module: ModuleKey,
  badge?: BadgeKey,
): NavItem => ({
  label,
  href,
  icon,
  module,
  badge,
});

export const navGroups: { title: string; items: NavItem[] }[] = [
  {
    title: "Work",
    items: [
      item("Overview", "/", Home, "overview"),
      item("Inbox", "/inbox", MessageSquare, "inbox", "unread"),
      item("Handoffs", "/handoffs", Handshake, "inbox", "handoffs"),
      item(
        "Tasks & follow-up",
        "/tasks",
        SquareCheckBig,
        "tasks",
        "overdueTasks",
      ),
      item(
        "Appointments",
        "/appointments",
        CalendarDays,
        "tasks",
        "todayAppointments",
      ),
    ],
  },
  // Leads and clients are kept apart (owner request): different records, pages and workflows.
  {
    title: "Lead management",
    items: [item("Leads", "/leads", Users, "leads", "unassigned")],
  },
  {
    title: "Client management",
    items: [
      item("Clients", "/clients", UserCheck, "clients", "clientAlerts"),
      item("Visa cases", "/applications", FileText, "applications"),
      item("All client files", "/documents", FolderOpen, "applications"),
      item("Visa requirements", "/clients/requirements", ListChecks, "clients"),
    ],
  },
  {
    title: "Money",
    items: [
      item("Money overview", "/finance", BarChart3, "finance"),
      item(
        "Bills & receipts",
        "/finance/invoices",
        ReceiptText,
        "finance",
        "overdueInvoices",
      ),
      item(
        "Payments",
        "/finance/payments",
        CreditCard,
        "finance",
        "unreconciled",
      ),
      item(
        "Office spending",
        "/finance/expenses",
        Wallet,
        "finance",
        "awaitingApproval",
      ),
    ],
  },
  {
    title: "Insight",
    items: [item("Reports", "/reports", PieChart, "reports")],
  },
  {
    title: "AI & channels",
    items: [
      item("Knowledge base", "/knowledge", BookOpen, "knowledge", "reviewDue"),
      item("Chatbot settings", "/chatbot", Bot, "chatbot"),
      item(
        "Integrations & logs",
        "/integrations",
        Plug,
        "integrations",
        "failures",
      ),
    ],
  },
  {
    title: "Admin",
    items: [
      item(
        "Configuration",
        "/admin/configuration",
        SlidersHorizontal,
        "settings",
      ),
      item("Team & access", "/admin/team", UserCog, "team", "pendingAccess"),
      item("Audit log", "/admin/audit", ShieldCheck, "audit"),
      item("Settings", "/admin/settings", Settings, "settings"),
    ],
  },
  {
    title: "Help",
    items: [item("How to use", "/guide", BookOpenCheck, "self")],
  },
];

const extraRoutes: [string, ModuleKey][] = [["/contacts", "leads"]];

/** The longest matching route prefix decides which module guards a path. */
export function moduleForPath(path: string): ModuleKey {
  if (path === "/") return "overview";
  const routes: [string, ModuleKey][] = [
    ...navGroups.flatMap((g) =>
      g.items.map((i): [string, ModuleKey] => [i.href, i.module]),
    ),
    ...extraRoutes,
  ];
  const hit = routes
    .filter(
      ([href]) =>
        href !== "/" && (path === href || path.startsWith(`${href}/`)),
    )
    .sort((a, b) => b[0].length - a[0].length)[0];
  return hit ? hit[1] : "self";
}

/** Every page, in menu order. */
export const pages = navGroups.flatMap((g) => g.items);

/**
 * What the menu shows: a few sections instead of every page. A section with
 * more than one page shows the others as tabs at the top of the page.
 */
export interface NavSection {
  label: string;
  /** Shorter name for the phone tab bar. */
  short: string;
  icon: LucideIcon;
  /** Its pages, in tab order. The link opens the first one the user may see. */
  hrefs: string[];
  /** Other paths that belong here, such as record pages not in the menu. */
  also?: string[];
}

export const navSections: NavSection[] = [
  { label: "Overview", short: "Home", icon: Home, hrefs: ["/"] },
  {
    label: "Inbox",
    short: "Inbox",
    icon: MessageSquare,
    hrefs: ["/inbox", "/handoffs"],
  },
  {
    label: "Tasks & appointments",
    short: "Tasks",
    icon: SquareCheckBig,
    hrefs: ["/tasks", "/appointments"],
  },
  {
    label: "Leads",
    short: "Leads",
    icon: Users,
    hrefs: ["/leads"],
    also: ["/contacts"],
  },
  {
    label: "Clients",
    short: "Clients",
    icon: UserCheck,
    hrefs: ["/clients", "/applications", "/documents"],
  },
  {
    label: "Money",
    short: "Money",
    icon: Wallet,
    hrefs: [
      "/finance",
      "/finance/invoices",
      "/finance/payments",
      "/finance/expenses",
    ],
    also: ["/finance"],
  },
  { label: "Reports", short: "Reports", icon: PieChart, hrefs: ["/reports"] },
];

/** Setting-up and checking pages, kept out of the way of daily work. */
export const setupSection: NavSection = {
  label: "Settings & admin",
  short: "Settings",
  icon: Settings,
  hrefs: [
    "/admin/configuration",
    "/admin/team",
    "/admin/settings",
    "/clients/requirements",
    "/knowledge",
    "/chatbot",
    "/integrations",
    "/admin/audit",
  ],
  also: ["/admin"],
};

/** The guide, open to everyone. */
export const helpSection: NavSection = {
  label: "How to use",
  short: "Help",
  icon: BookOpenCheck,
  hrefs: ["/guide"],
};

/** Tab names, where the page name would repeat the section name. */
export const tabLabels: Record<string, string> = {
  "/inbox": "Messages",
  "/finance": "Summary",
  "/clients": "Clients",
  "/admin/team": "Team & access",
};
