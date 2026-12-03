"use client";
import {
  ArrowLeft,
  Download,
  LayoutGrid,
  LogOut,
  Plus,
  UserRound,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, Menu, type MenuItem } from "@/components/ui/overlay";
import { type BadgeKey, type NavItem, navGroups } from "@/config/nav";
import { accessFor } from "@/config/roles";
import { usePreferences } from "@/data/preferences";
import { t } from "@/i18n/en";
import { cn } from "@/lib/format";
import { ThemeChoice } from "./theme";
import { useInstall } from "./use-install";

type Badges = Partial<Record<BadgeKey, number>>;

export const isActive = (path: string, href: string) => {
  if (href === "/" || href === "/finance") return path === href;
  if (href === "/leads" && path.startsWith("/contacts")) return true;
  if (href === "/clients" && path.startsWith("/clients/requirements"))
    return false;
  return path === href || path.startsWith(`${href}/`);
};

const allItems = navGroups.flatMap((g) => g.items);
/** The first four are shown on phones; wider screens have room for two more. */
const tabOrder = [
  "/",
  "/leads",
  "/clients",
  "/tasks",
  "/inbox",
  "/appointments",
  "/applications",
  "/finance",
  "/reports",
];

function useAllowed() {
  const { role } = usePreferences();
  return (item: NavItem) => accessFor(role, item.module) !== "none";
}

const shortLabel = (item: NavItem) =>
  item.href === "/finance" ? "Finance" : (item.label.split(" ")[0] ?? "");

function Count({ value }: { value?: number }) {
  return value ? (
    <span className="absolute -right-2.5 -top-1 min-w-4 rounded-full bg-red px-1 text-center text-[10px] font-bold leading-4 text-on-brand">
      {value}
    </span>
  ) : null;
}

function InstallSection() {
  const { state, prompt } = useInstall();
  if (state === "installed") return null;
  return (
    <section className="rounded-2xl bg-pale p-4">
      <p className="flex items-center gap-2 font-bold">
        <Download className="size-5 text-navy" aria-hidden />
        Use it like an app
      </p>
      {state === "ready" ? (
        <>
          <p className="mb-3 text-[13px] text-ink-2">
            Opens from your home screen without browser bars.
          </p>
          <Button variant="primary" size="lg" onClick={() => void prompt()}>
            Install app
          </Button>
        </>
      ) : (
        <ul className="mt-1 text-[13px] text-ink-2">
          <li>
            <b>iPhone or iPad:</b> Share button, then “Add to Home Screen”.
          </li>
          <li>
            <b>Android:</b> browser menu ⋮, then “Add to Home screen” or
            “Install app”.
          </li>
        </ul>
      )}
    </section>
  );
}

function MoreSheet({
  badges,
  onClose,
}: {
  badges: Badges;
  onClose: () => void;
}) {
  const path = usePathname();
  const allowed = useAllowed();
  const tile =
    "pressable flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl p-2 text-center text-xs font-semibold leading-4";
  return (
    <Dialog open onClose={onClose} title="Menu">
      <div className="app-chrome space-y-5">
        {navGroups.map((group) => {
          const items = group.items.filter(allowed);
          if (!items.length) return null;
          return (
            <section key={group.title}>
              <h3 className="mb-2 text-[13px] font-semibold text-ink">
                {group.title}
              </h3>
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {items.map((item) => {
                  const active = isActive(path, item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onClose}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          tile,
                          active ? "bg-gold text-on-gold" : "bg-page",
                        )}
                      >
                        <span className="relative">
                          <item.icon
                            className={cn("size-6", !active && "text-navy")}
                            aria-hidden
                          />
                          <Count
                            value={item.badge ? badges[item.badge] : undefined}
                          />
                        </span>
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        <section>
          <h3 className="mb-2 text-[13px] font-semibold text-ink">
            Appearance
          </h3>
          <ThemeChoice />
        </section>
        <InstallSection />
        <div className="grid grid-cols-2 gap-2">
          <Link
            href="/profile"
            onClick={onClose}
            className="pressable flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-page font-semibold"
          >
            <UserRound className="size-5" aria-hidden />
            {t.profile}
          </Link>
          <Link
            href="/sign-in"
            className="pressable flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-page font-semibold"
          >
            <LogOut className="size-5" aria-hidden />
            {t.signOut}
          </Link>
        </div>
      </div>
    </Dialog>
  );
}

export function BottomTabs({ badges }: { badges: Badges }) {
  const path = usePathname();
  const allowed = useAllowed();
  const [more, setMore] = useState(false);
  const tabs = tabOrder
    .map((href) => allItems.find((i) => i.href === href))
    .filter((i): i is NavItem => !!i && allowed(i))
    .slice(0, 6);
  const covered = tabs.some((i) => isActive(path, i.href));
  const tab =
    "pressable flex min-h-14 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 text-[11px] font-semibold";
  const pill = (active: boolean) =>
    cn(
      "relative flex h-7 w-14 items-center justify-center rounded-full",
      active && "bg-gold text-on-gold",
    );
  return (
    <>
      <nav
        aria-label="Quick"
        className="app-chrome fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <div className="mx-auto flex max-w-3xl px-[env(safe-area-inset-left)] py-1">
          {tabs.map((item, index) => {
            const active = isActive(path, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  tab,
                  active ? "text-ink" : "text-ink-2",
                  index > 3 && "max-sm:hidden",
                )}
              >
                <span className={pill(active)}>
                  <span className="relative">
                    <item.icon className="size-5" aria-hidden />
                    <Count
                      value={item.badge ? badges[item.badge] : undefined}
                    />
                  </span>
                </span>
                {shortLabel(item)}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMore(true)}
            className={cn(tab, covered ? "text-ink-2" : "text-ink")}
          >
            <span className={pill(!covered)}>
              <LayoutGrid className="size-5" aria-hidden />
            </span>
            More
          </button>
        </div>
      </nav>
      {more ? (
        <MoreSheet badges={badges} onClose={() => setMore(false)} />
      ) : null}
    </>
  );
}

/** Floating "create" button, the phone and tablet version of the top-bar menu. */
export function CreateButton({ items }: { items: MenuItem[] }) {
  const path = usePathname();
  // The inbox composer sits where the button would, so it is left out there.
  if (!items.length || path.startsWith("/inbox")) return null;
  return (
    <div className="app-chrome fixed bottom-[calc(env(safe-area-inset-bottom)+80px)] right-[calc(env(safe-area-inset-right)+16px)] z-30 lg:hidden">
      <Menu
        label={t.create}
        items={items}
        trigger={
          <button
            type="button"
            aria-label={t.create}
            className="flex size-14 cursor-pointer items-center justify-center rounded-full bg-gold text-on-gold shadow-overlay"
          >
            <Plus className="size-7" aria-hidden />
          </button>
        }
      />
    </div>
  );
}

/** Left side of the compact header: a back button inside a record, otherwise the brand mark. */
export function HeaderLead() {
  const path = usePathname();
  const router = useRouter();
  const root = path === "/" || allItems.some((i) => i.href === path);
  const section =
    allItems
      .filter((i) => i.href !== "/" && isActive(path, i.href))
      .sort((a, b) => b.href.length - a.href.length)[0]?.label ??
    (path === "/" ? "ICE Global" : "Back");
  const parent = path.slice(0, path.lastIndexOf("/")) || "/";
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2 lg:hidden">
      {root ? (
        <Link href="/" aria-label="Overview" className="shrink-0">
          <Image
            className="rounded-full bg-plate p-0.5"
            src="/brand/ice-global-mark.svg"
            alt=""
            width={34}
            height={34}
            unoptimized
          />
        </Link>
      ) : (
        <button
          type="button"
          aria-label="Back"
          onClick={() =>
            window.history.length > 1 ? router.back() : router.push(parent)
          }
          className="-ml-2 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-navy"
        >
          <ArrowLeft className="size-6" aria-hidden />
        </button>
      )}
      <span className="truncate font-bold">{section}</span>
    </div>
  );
}
