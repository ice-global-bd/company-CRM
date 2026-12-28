"use client";
import {
  Bell,
  ChevronDown,
  ChevronsLeft,
  Plus,
  Search,
  WifiOff,
  Wrench,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Popover } from "radix-ui";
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
import { isLive } from "@/config/env";
import { roleLabels } from "@/config/lists";
import { type BadgeKey, moduleForPath } from "@/config/nav";
import { accessFor, roleIds } from "@/config/roles";
import { useList } from "@/data";
import { signOut } from "@/data/api/session";
import {
  setPreferences,
  useCurrentUserId,
  usePreferences,
} from "@/data/preferences";
import type { RoleId } from "@/data/types";
import { AppointmentDialog } from "@/features/appointments/appointment-dialog";
import { useClientViews } from "@/features/clients/model";
import { InvoiceDialog } from "@/features/finance/invoice-dialog";
import { LeadDialog } from "@/features/leads/lead-dialog";
import { NotificationList } from "@/features/notifications/notification-list";
import { useStaff } from "@/features/shared/lookups";
import { TaskDialog } from "@/features/tasks/task-dialogs";
import { t } from "@/i18n/en";
import { cn, dayKey } from "@/lib/format";
import { BottomTabs, CreateButton, HeaderLead } from "./mobile-nav";
import { RoleAccessSync } from "./role-access-sync";
import { SearchPalette } from "./search-palette";
import {
  SectionTabs,
  type ShownSection,
  sectionActive,
  useSections,
} from "./sections";
import { TextSizeButton } from "./text-size";
import { useScrollHidden } from "./use-scroll-hidden";
import { ThemeButton } from "./theme";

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
  const clientViews = useClientViews().data ?? [];
  const { role } = usePreferences();
  const me = useCurrentUserId();
  const mine = <T extends { ownerId?: string }>(rows: T[]) =>
    role === "counsellor" ? rows.filter((r) => r.ownerId === me) : rows;
  const today = dayKey(new Date());
  return {
    unassigned: leads.filter((l) => !l.ownerId && !l.clientId).length,
    clientAlerts: clientViews.filter((v) => v.alerts.some((a) => a.urgent))
      .length,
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

/** `rail` = icons only. "auto" shows the rail between 992 and 1199 px. */
function Sidebar({ rail }: { rail: boolean }) {
  const path = usePathname();
  const badges = useNavBadges();
  const { main, setup, help } = useSections(badges);
  // Both versions stay in place and fade, so opening and closing has no jump.
  const fade = "transition-opacity duration-200";
  const wide = cn(fade, rail ? "opacity-0" : "max-xl:opacity-0");
  const narrow = cn(fade, !rail && "xl:opacity-0");
  const link = (section: ShownSection) => {
    const active = sectionActive(path, section);
    return (
      <li key={section.label}>
        <Link
          href={section.href}
          title={section.label}
          aria-current={active ? "page" : undefined}
          className={cn(
            "relative flex min-h-11 items-center gap-3 overflow-hidden rounded-control px-3 text-sm transition-colors duration-300",
            active
              ? "menu-chosen bg-gold font-semibold text-on-gold delay-150"
              : "text-on-brand hover:bg-on-brand/10",
          )}
        >
          <section.icon className="size-5 shrink-0" aria-hidden />
          <span
            className={cn(
              "min-w-0 flex-1 overflow-hidden whitespace-nowrap",
              wide,
            )}
          >
            {section.label}
          </span>
          {section.count ? (
            <>
              <span
                className={cn(
                  "shrink-0 text-xs tabular-nums",
                  active ? "font-semibold" : "text-on-brand/75",
                  wide,
                )}
              >
                {section.count}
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
    <div className="on-navy flex h-full flex-col bg-sidebar text-on-brand">
      <Link
        href="/"
        className="relative m-3 flex h-14 shrink-0 items-center justify-center overflow-hidden rounded-control bg-plate"
      >
        <Image
          src="/brand/ice-global-logo.svg"
          alt="ICE Global"
          width={180}
          height={48}
          className={cn("h-11 w-auto max-w-none shrink-0 object-contain", wide)}
          unoptimized
          priority
        />
        <Image
          src="/brand/ice-global-mark.svg"
          alt=""
          width={40}
          height={40}
          className={cn("absolute inset-0 m-auto size-10 object-contain", narrow)}
          unoptimized
          priority
        />
      </Link>
      <nav
        aria-label="Main"
        data-main-nav
        className="menu-glide flex min-h-0 flex-1 flex-col overflow-y-auto px-3 pb-4 [--menu-radius:var(--radius-control)]"
      >
        <ul className="space-y-1">{main.map(link)}</ul>
        <ul className="mt-auto space-y-1 border-t border-on-brand/20 pt-3">
          {help ? link(help) : null}
          {setup ? link(setup) : null}
        </ul>
      </nav>
    </div>
  );
}

function DevTools() {
  const prefs = usePreferences();
  const toggle = (key: "forceError" | "forceEmpty", label: string) => (
    <label className="flex min-h-9 items-center gap-2">
      <input
        type="checkbox"
        checked={prefs[key]}
        onChange={(e) => setPreferences({ [key]: e.target.checked })}
        className="size-5"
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
          className="z-60 w-72 rounded-card border border-line bg-surface p-4 text-xs shadow-overlay"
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
      className="flex items-center gap-2 bg-warning-bg px-4 py-2 text-xs text-warning"
    >
      <WifiOff className="size-4" aria-hidden />
      {t.offline}
    </div>
  );
}

type Creating = "lead" | "task" | "appointment" | "invoice" | null;

function TopBar() {
  const hidden = useScrollHidden();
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
    ["invoice", "Bill", accessFor(role, "finance") === "full"],
  ];
  const create = options
    .filter(([, , ok]) => ok)
    .map(([id, label]) => ({ label, onSelect: () => setCreating(id) }));
  const name = users.length ? nameOf(me) : "";

  return (
    <header
      className={cn(
        "app-chrome slide-top-bar glass-bar sticky top-[max(0.75rem,env(safe-area-inset-top))] z-30 mx-3.5 mt-[max(0.75rem,env(safe-area-inset-top))] flex h-14 items-center gap-1 rounded-full px-3 transition-transform duration-300 focus-within:translate-y-0 md:mx-5 md:gap-2 md:px-5 lg:h-[4.5rem] xl:mx-8",
        // Only below the desktop layout, where the page is scrolled like an app.
        hidden && "max-lg:-translate-y-[calc(100%+1.5rem)]",
      )}
    >
      <HeaderLead />
      <button
        type="button"
        onClick={() => setSearching(true)}
        aria-label={t.search}
        className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-full text-xs text-ink-2 lg:max-w-md lg:flex-1 lg:justify-start lg:rounded-control lg:border lg:border-line-2 lg:bg-surface lg:px-3 lg:hover:border-navy"
      >
        <Search className="size-4 shrink-0 text-navy" aria-hidden />
        <span className="truncate max-lg:sr-only">{t.search}</span>
        <kbd className="ml-auto whitespace-nowrap rounded-full bg-neutral-bg px-2.5 text-xs font-bold leading-6 text-neutral max-lg:hidden">
          Ctrl K
        </kbd>
      </button>
      <div className="flex items-center gap-0.5 sm:gap-2 lg:ml-auto">
        {isLive ? null : <DevTools />}
        <TextSizeButton />
        <ThemeButton className="max-sm:hidden" />
        {create.length ? (
          <div className="max-lg:hidden">
            <Menu
              label={t.create}
              items={create}
              trigger={
                <Button variant="outline" icon={Plus} aria-label={t.create}>
                  <span className="max-md:sr-only">{t.create}</span>
                </Button>
              }
            />
          </div>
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
                    className="text-xs font-semibold text-navy underline"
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
            {
              label: t.signOut,
              onSelect: () =>
                isLive ? void signOut() : router.push("/sign-in"),
            },
          ]}
          trigger={
            <button
              type="button"
              className="flex min-h-11 cursor-pointer items-center gap-2"
              aria-label={`Account menu for ${name}`}
            >
              <Avatar
                name={name || roleLabels[role]}
                photo={users.find((u) => u.id === me)?.photo}
              />
              <span className="text-left leading-4 max-xl:hidden">
                <span className="block text-xs font-semibold">
                  {name}
                </span>
                <Badge>{roleLabels[role]}</Badge>
              </span>
              <ChevronDown className="size-4 max-sm:hidden" aria-hidden />
            </button>
          }
        />
      </div>
      <CreateButton items={create} />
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

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { role, collapsed } = usePreferences();
  const badges = useNavBadges();
  // Only after a click, so a saved "closed" sidebar does not play it on every load.
  const [moves, setMoves] = useState(false);
  const allowed = accessFor(role, moduleForPath(path)) !== "none";

  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only z-80 bg-gold px-4 py-2 font-bold text-on-gold focus:not-sr-only focus:fixed focus:left-2 focus:top-2"
      >
        {t.skip}
      </a>
      <aside
        className={cn(
          "slide-side-bar fixed inset-y-0 left-0 z-30 hidden lg:block",
          collapsed ? "w-18" : "w-18 xl:w-66",
          moves && "transition-[width] duration-350 ease-out",
        )}
      >
        <Sidebar rail={collapsed} />
        <button
          type="button"
          onClick={() => {
            setMoves(true);
            setPreferences({ collapsed: !collapsed });
          }}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="absolute -right-4 top-[80px] hidden size-9 cursor-pointer items-center justify-center rounded-full border border-line-2 bg-surface text-navy shadow-card xl:flex"
        >
          <ChevronsLeft
            className={cn(
              "size-4 transition-transform duration-350",
              collapsed && "rotate-180",
            )}
            aria-hidden
          />
        </button>
      </aside>

      <div
        className={cn(
          "flex min-w-0 flex-col",
          collapsed ? "lg:pl-18" : "lg:pl-18 xl:pl-66",
          moves && "transition-[padding] duration-350 ease-out",
        )}
      >
        <TopBar />
        <OfflineBanner />
        <main
          id="main"
          className="min-w-0 overflow-x-clip p-3.5 pb-[calc(env(safe-area-inset-bottom)+160px)] md:p-5 md:pb-[calc(env(safe-area-inset-bottom)+160px)] lg:pb-8 xl:p-8"
        >
          {allowed ? (
            <>
              <SectionTabs badges={badges} />
              {children}
            </>
          ) : (
            <PermissionDenied />
          )}
        </main>
      </div>

      <BottomTabs badges={badges} />
      <RoleAccessSync />
    </div>
  );
}
