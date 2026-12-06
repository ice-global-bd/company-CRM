import {
  BarChart3,
  BookOpen,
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
      item("Documents", "/documents", FolderOpen, "applications"),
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
      item("Team & access", "/admin/team", UserCog, "team", "pendingAccess"),
      item("Audit log", "/admin/audit", ShieldCheck, "audit"),
      item("Settings", "/admin/settings", Settings, "settings"),
    ],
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
