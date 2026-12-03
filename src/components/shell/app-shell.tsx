"use client";
import {
  Bell,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  Menu as MenuIcon,
  MoreHorizontal,
  Plus,
  Search,
  WifiOff,
  Wrench,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Dialog as RadixDialog, Popover } from "radix-ui";
import {
  type ReactNode,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { Avatar, Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Menu } from "@/components/ui/overlay";
import { PermissionDenied } from "@/components/ui/states";
import {
  type BadgeKey,
  moduleForPath,
  type NavItem,
  navGroups,
} from "@/config/nav";
import { accessFor, roleIds } from "@/config/roles";
import { roleLabels } from "@/config/lists";
import { useList } from "@/data";
import {
  setPreferences,
  useCurrentUserId,
  usePreferences,
} from "@/data/preferences";
import type { RoleId } from "@/data/types";
import { AppointmentDialog } from "@/features/appointments/appointment-dialog";
import { InvoiceDialog } from "@/features/finance/invoice-dialog";
import { LeadDialog } from "@/features/leads/lead-dialog";
import { NotificationList } from "@/features/notifications/notification-list";
import { useStaff } from "@/features/shared/lookups";
import { TaskDialog } from "@/features/tasks/task-dialogs";
import { t } from "@/i18n/en";
import { cn, dayKey } from "@/lib/format";
import { SearchPalette } from "./search-palette";

function useNavBadges(): Partial<Record<BadgeKey, number>> {
  const leads = useList("leads").data ?? [];
  const conversations = useList("conversations").data ?? [];
  const handoffs = useList("handoffs").data ?? [];
  const tasks = useList("tasks").data ?? [];
  const appointments = useList("appointments").data ?? [];
  const invoices = useList("invoices").data ?? [];
  const payments = useList("payments").data ?? [];
  const expenses = useList("expenses").data ?? [];
  const knowledge = useList("knowledge").data ?? [];
  const failures = useList("failures").data ?? [];
  const users = useList("users").data ?? [];
  const { role } = usePreferences();
  const me = useCurrentUserId();
  const mine = <T extends { ownerId?: string }>(rows: T[]) =>
    role === "counsellor" ? rows.filter((r) => r.ownerId === me) : rows;
  const today = dayKey(new Date());
  return {
    unassigned: leads.filter((l) => !l.ownerId).length,
    unread: conversations.reduce((n, c) => n + c.unread, 0),
    handoffs: handoffs.filter((h) => h.status !== "Resolved").length,
    overdueTasks: mine(tasks).filter(
      (x) => x.state !== "Done" && dayKey(x.dueAt) < today,
    ).length,
    todayAppointments: appointments.filter(
      (a) => dayKey(a.start) === today && a.status !== "Cancelled",
    ).length,
    overdueInvoices: invoices.filter((i) => i.status === "Overdue").length,
    unreconciled: payments.filter((p) => !p.reconciled).length,
    awaitingApproval: expenses.filter((e) => e.status === "Submitted").length,
    reviewDue: knowledge.filter((k) => k.status === "Due for review").length,
    failures: failures.filter(
      (f) => f.state === "Failed" || f.state === "Pending",
    ).length,
    pendingAccess: users.filter((u) => u.status === "Invited").length,
  };
}

const isActive = (path: string, href: string) => {
  if (href === "/" || href === "/finance") return path === href;
  if (href === "/leads" && path.startsWith("/contacts")) return true;
  return path === href || path.startsWith(`${href}/`);
};

/** `rail` = icons only. "auto" shows the rail between 992 and 1199 px. */
function Sidebar({
  rail,
  onNavigate,
  drawer,
}: {
  rail: boolean;
  onNavigate?: () => void;
  drawer?: boolean;
}) {
  const path = usePathname();
  const { role } = usePreferences();
  const badges = useNavBadges();
  const wide = drawer ? "" : rail ? "hidden" : "lg:max-xl:hidden";
  const narrow = drawer ? "hidden" : rail ? "" : "hidden lg:max-xl:block";
  const link = (item: NavItem) => {
    const active = isActive(path, item.href);
    const count = item.badge ? badges[item.badge] : 0;
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          onClick={onNavigate}
          title={item.label}
          aria-current={active ? "page" : undefined}
          className={cn(
            "relative flex min-h-11 items-center gap-3 rounded-control px-3 text-[14px] font-medium",
            active
              ? "bg-gold font-bold text-ink"
              : "text-surface hover:bg-surface/10",
          )}
        >
          <item.icon className="size-5 shrink-0" aria-hidden />
          <span
            className={cn(
              "min-w-0 flex-1 truncate",
              rail && !drawer && "sr-only",
              !rail && !drawer && "lg:max-xl:sr-only",
            )}
          >
            {item.label}
          </span>
          {count ? (
            <>
              <span
                className={cn(
                  "rounded-full px-1.5 text-[11px] font-bold",
                  active ? "bg-ink text-surface" : "bg-surface/20",
                  wide,
                )}
              >
                {count}
              </span>
              <span
                className={cn(
                  "absolute right-1.5 top-1.5 size-2 rounded-full bg-red",
                  narrow,
                )}
                aria-hidden
              />
            </>
          ) : null}
        </Link>
      </li>
    );
  };
  return (
    <div className="on-navy flex h-full flex-col bg-navy text-surface">
      <Link
        href="/"
        onClick={onNavigate}
        className="m-3 flex h-14 shrink-0 items-center justify-center rounded-control bg-surface px-2"
      >
        <Image
          src="/brand/ice-global-logo.svg"
          alt="ICE Global"
          width={180}
          height={48}
          className={cn("h-11 w-auto max-w-full object-contain", wide)}
          unoptimized
          priority
        />
        <span className={cn("text-lg font-bold text-navy", narrow)}>ICE</span>
      </Link>
      <nav
        aria-label="Main"
        className="min-h-0 flex-1 overflow-y-auto px-3 pb-4"
      >
        {navGroups.map((group) => {
          const items = group.items.filter(
            (i) => accessFor(role, i.module) !== "none",
          );
          if (!items.length) return null;
          return (
            <div key={group.title} className="mt-3 first:mt-0">
              <p
                className={cn(
                  "px-3 pb-1 text-[11px] font-bold uppercase tracking-[0.11em] text-surface/70",
                  wide,
                )}
              >
                {group.title}
              </p>
              <hr className={cn("mb-2 border-surface/20", narrow)} />
              <ul className="space-y-0.5">{items.map(link)}</ul>
            </div>
          );
        })}
      </nav>
    </div>
  );
}

function DevTools() {
  const prefs = usePreferences();
  const toggle = (
    key: "forceError" | "forceEmpty" | "demoFigures",
    label: string,
  ) => (
    <label className="flex min-h-9 items-center gap-2">
      <input
        type="checkbox"
        checked={prefs[key]}
        onChange={(e) => setPreferences({ [key]: e.target.checked })}
        className="size-4 accent-navy"
      />
      {label}
    </label>
  );
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full bg-warning-bg px-3 text-xs font-bold text-warning pointer-coarse:min-h-11"
        >
          <Wrench className="size-3.5" aria-hidden />
          <span className="max-xs:sr-only">{t.demoData}</span>
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={6}
          className="z-60 w-72 rounded-card border border-line bg-surface p-4 text-[13px] shadow-overlay"
        >
          <p className="mb-3 text-ink-2">{t.demoNote}</p>
          <label className="block font-semibold">
            {t.roleSwitcher}
            <select
              value={prefs.role}
              onChange={(e) =>
                setPreferences({ role: e.target.value as RoleId })
              }
              className="control mt-1"
            >
              {roleIds.map((r) => (
                <option key={r} value={r}>
                  {roleLabels[r]}
                </option>
              ))}
            </select>
          </label>
          <div className="mt-3">
            {toggle("demoFigures", "Show demo money figures")}
            {toggle("forceEmpty", "Force empty states")}
            {toggle("forceError", "Force errors")}
          </div>
          <Link
            href="/dev/components"
            className="mt-2 inline-block font-semibold text-navy underline"
          >
            Component gallery
          </Link>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function OfflineBanner() {
  const online = useSyncExternalStore(
    (l) => {
      window.addEventListener("online", l);
      window.addEventListener("offline", l);
      return () => {
        window.removeEventListener("online", l);
        window.removeEventListener("offline", l);
      };
    },
    () => navigator.onLine,
    () => true,
  );
  return online ? null : (
    <div
      role="status"
      className="flex items-center gap-2 bg-warning-bg px-4 py-2 text-[13px] text-warning"
    >
      <WifiOff className="size-4" aria-hidden />
      {t.offline}
    </div>
  );
}

type Creating = "lead" | "task" | "appointment" | "invoice" | null;

function TopBar({ onMenu }: { onMenu: () => void }) {
  const router = useRouter();
  const { role } = usePreferences();
  const me = useCurrentUserId();
  const { users, nameOf } = useStaff();
  const unread = (useList("notifications").data ?? []).filter(
    (n) => !n.read,
  ).length;
  const [searching, setSearching] = useState(false);
  const [creating, setCreating] = useState<Creating>(null);
  const close = () => setCreating(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearching(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const options: [Creating, string, boolean][] = [
    [
      "lead",
      "Lead",
      accessFor(role, "leads") === "full" || role === "counsellor",
    ],
    ["task", "Task", accessFor(role, "tasks") !== "none"],
    [
      "appointment",
      "Appointment",
      accessFor(role, "tasks") !== "none" && role !== "finance",
    ],
    ["invoice", "Invoice", accessFor(role, "finance") === "full"],
  ];
  const create = options
    .filter(([, , ok]) => ok)
    .map(([id, label]) => ({ label, onSelect: () => setCreating(id) }));
  const name = users.length ? nameOf(me) : "";

  return (
    <header className="sticky top-0 z-30 flex h-[72px] items-center gap-2 border-b border-line bg-surface px-3.5 md:px-5">
      <IconButton
        label="Open navigation"
        icon={MenuIcon}
        onClick={onMenu}
        className="lg:hidden"
      />
      <button
        type="button"
        onClick={() => setSearching(true)}
        className="flex min-h-11 min-w-11 cursor-pointer items-center gap-2 rounded-control bg-page px-3 text-[14px] text-ink-2 md:max-w-md md:flex-1"
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="truncate max-md:sr-only">{t.search}</span>
        <kbd className="ml-auto text-xs max-lg:hidden">Ctrl K</kbd>
      </button>
      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        <DevTools />
        {create.length ? (
          <Menu
            label={t.create}
            items={create}
            trigger={
              <Button variant="outline" icon={Plus} aria-label={t.create}>
                <span className="max-md:sr-only">{t.create}</span>
              </Button>
            }
          />
        ) : null}
        <Popover.Root>
          <Popover.Trigger asChild>
            <span className="relative">
              <IconButton
                label={`${t.notifications}${unread ? `, ${unread} unread` : ""}`}
                icon={Bell}
              />
              {unread ? (
                <span
                  className="pointer-events-none absolute right-1.5 top-1.5 size-2.5 rounded-full bg-red"
                  aria-hidden
                />
              ) : null}
            </span>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="end"
              sideOffset={6}
              className="z-60 max-h-[70vh] w-[min(360px,calc(100vw-24px))] overflow-y-auto rounded-card border border-line bg-surface p-3 shadow-overlay"
            >
              <div className="mb-2 flex items-center justify-between">
                <p className="font-bold">{t.notifications}</p>
                <Popover.Close asChild>
                  <Link
                    href="/notifications"
                    className="text-[13px] font-semibold text-navy underline"
                  >
                    View all
                  </Link>
                </Popover.Close>
              </div>
              <NotificationList limit={5} />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
        <Menu
          label="Account"
          items={[
            { label: t.profile, onSelect: () => router.push("/profile") },
            {
              label: t.sessions,
              onSelect: () => router.push("/profile#sessions"),
            },
            { label: t.signOut, onSelect: () => router.push("/sign-in") },
          ]}
          trigger={
            <button
              type="button"
              className="flex min-h-11 cursor-pointer items-center gap-2"
              aria-label={`Account menu for ${name}`}
            >
              <Avatar name={name || roleLabels[role]} />
              <span className="text-left leading-4 max-xl:hidden">
                <span className="block text-[13px] font-semibold">{name}</span>
                <Badge>{roleLabels[role]}</Badge>
              </span>
              <ChevronDown className="size-4 max-sm:hidden" aria-hidden />
            </button>
          }
        />
      </div>
      {searching ? <SearchPalette onClose={() => setSearching(false)} /> : null}
      {creating === "lead" ? <LeadDialog open onClose={close} /> : null}
      {creating === "task" ? <TaskDialog open onClose={close} /> : null}
      {creating === "appointment" ? (
        <AppointmentDialog open onClose={close} />
      ) : null}
      {creating === "invoice" ? <InvoiceDialog open onClose={close} /> : null}
    </header>
  );
}

const bottomItems = ["/", "/leads", "/inbox", "/tasks"];

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { role, collapsed } = usePreferences();
  const [menu, setMenu] = useState(false);
  const allowed = accessFor(role, moduleForPath(path)) !== "none";
  const bottom = navGroups
    .flatMap((g) => g.items)
    .filter(
      (i) =>
        bottomItems.includes(i.href) && accessFor(role, i.module) !== "none",
    );

  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only z-80 bg-gold px-4 py-2 font-bold focus:not-sr-only focus:fixed focus:left-2 focus:top-2"
      >
        {t.skip}
      </a>
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden lg:block",
          collapsed ? "w-[72px]" : "w-[72px] xl:w-[264px]",
        )}
      >
        <Sidebar rail={collapsed} />
        <button
          type="button"
          onClick={() => setPreferences({ collapsed: !collapsed })}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="absolute -right-3 top-[84px] hidden size-7 cursor-pointer items-center justify-center rounded-full border border-line-2 bg-surface text-navy shadow-card xl:flex"
        >
          {collapsed ? (
            <ChevronsRight className="size-4" aria-hidden />
          ) : (
            <ChevronsLeft className="size-4" aria-hidden />
          )}
        </button>
      </aside>

      <RadixDialog.Root open={menu} onOpenChange={setMenu}>
        <RadixDialog.Portal>
          <RadixDialog.Overlay className="fixed inset-0 z-40 bg-ink/40" />
          <RadixDialog.Content
            aria-describedby={undefined}
            className="fixed inset-y-0 left-0 z-50 w-[min(280px,85vw)] shadow-overlay"
          >
            <RadixDialog.Title className="sr-only">
              Navigation
            </RadixDialog.Title>
            <Sidebar rail={false} drawer onNavigate={() => setMenu(false)} />
            <RadixDialog.Close
              className="absolute -right-11 top-3 flex size-9 items-center justify-center rounded-control bg-surface"
              aria-label="Close navigation"
            >
              <X className="size-5" aria-hidden />
            </RadixDialog.Close>
          </RadixDialog.Content>
        </RadixDialog.Portal>
      </RadixDialog.Root>

      <div
        className={cn(
          "flex min-w-0 flex-col",
          collapsed ? "lg:pl-[72px]" : "lg:pl-[72px] xl:pl-[264px]",
        )}
      >
        <TopBar onMenu={() => setMenu(true)} />
        <OfflineBanner />
        <main
          id="main"
          className="min-w-0 space-y-5 p-3.5 pb-24 sm:pb-8 md:p-5 xl:p-8"
        >
          {allowed ? children : <PermissionDenied />}
        </main>
      </div>

      <nav
        aria-label="Quick"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface sm:hidden"
      >
        {bottom.map((i) => (
          <Link
            key={i.href}
            href={i.href}
            aria-current={isActive(path, i.href) ? "page" : undefined}
            className={cn(
              "flex min-h-14 flex-1 flex-col items-center justify-center text-[11px] font-semibold text-navy",
              isActive(path, i.href) && "border-t-[3px] border-gold bg-pale",
            )}
          >
            <i.icon className="size-5" aria-hidden />
            {i.label.split(" ")[0]}
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setMenu(true)}
          className="flex min-h-14 flex-1 cursor-pointer flex-col items-center justify-center text-[11px] font-semibold text-navy"
        >
          <MoreHorizontal className="size-5" aria-hidden />
          More
        </button>
      </nav>
    </div>
  );
}
