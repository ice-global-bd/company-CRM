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
import { pages } from "@/config/nav";
import { t } from "@/i18n/en";
import { cn } from "@/lib/format";
import {
  type Badges,
  isActive,
  type ShownSection,
  sectionActive,
  useSections,
} from "./sections";
import { TextSizeSlider } from "./text-size";
import { useScrollHidden } from "./use-scroll-hidden";
import { ThemeChoice } from "./theme";
import { useInstall } from "./use-install";

export { isActive };

const allItems = pages;
/** Phone tab bar order; wider screens show two more. */
const tabOrder = [
  "Overview",
  "Leads",
  "Clients",
  "Tasks & appointments",
  "Inbox",
  "Money",
];

function Count({ value }: { value?: number }) {
  return value ? (
    <span className="absolute -right-2.5 -top-1 min-w-4 rounded-full bg-red px-1 text-center text-[0.625rem] font-bold leading-4 text-on-brand">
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
          <p className="mb-3 text-[0.875rem] text-ink-2">
            Opens from your home screen without browser bars.
          </p>
          <Button variant="primary" size="lg" onClick={() => void prompt()}>
            Install app
          </Button>
        </>
      ) : (
        <ul className="mt-1 text-[0.875rem] text-ink-2">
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
  const { main, setup, help } = useSections(badges);
  const tile =
    "pressable flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl p-2 text-center text-[0.8125rem] font-semibold leading-4";
  const tiles = (
    entries: {
      key: string;
      href: string;
      label: string;
      icon: ShownSection["icon"];
      count?: number;
      active: boolean;
    }[],
  ) => (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {entries.map((e) => (
        <li key={e.key}>
          <Link
            href={e.href}
            onClick={onClose}
            aria-current={e.active ? "page" : undefined}
            className={cn(tile, e.active ? "bg-gold text-on-gold" : "bg-page")}
          >
            <span className="relative">
              <e.icon
                className={cn("size-6", !e.active && "text-navy")}
                aria-hidden
              />
              <Count value={e.count} />
            </span>
            {e.label}
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <Dialog open onClose={onClose} title="Menu">
      <div className="app-chrome space-y-5">
        <section>
          <h3 className="mb-2 text-[0.875rem] font-semibold text-ink">
            Daily work
          </h3>
          {tiles(
            [...main, ...(help ? [help] : [])].map((s) => ({
              key: s.label,
              href: s.href,
              label: s.label,
              icon: s.icon,
              count: s.count,
              active: sectionActive(path, s),
            })),
          )}
        </section>
        {setup ? (
          <section>
            <h3 className="mb-2 text-[0.875rem] font-semibold text-ink">
              {setup.label}
            </h3>
            {tiles(
              setup.items.map((i) => ({
                key: i.href,
                href: i.href,
                label: i.label,
                icon: i.icon,
                count: i.badge ? badges[i.badge] : undefined,
                active: isActive(path, i.href),
              })),
            )}
          </section>
        ) : null}
        <section className="space-y-3">
          <h3 className="text-[0.875rem] font-semibold text-ink">
            Appearance
          </h3>
          <TextSizeSlider />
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
  const { main } = useSections(badges);
  const [more, setMore] = useState(false);
  const hidden = useScrollHidden();
  const tabs = tabOrder
    .map((label) => main.find((s) => s.label === label))
    .filter((s): s is ShownSection => !!s)
    .slice(0, 6);
  const covered = tabs.some((s) => sectionActive(path, s));
  const tab =
    "pressable flex min-h-14 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-semibold";
  const pill = (active: boolean) =>
    cn(
      "relative flex h-7 w-14 items-center justify-center rounded-full",
      active && "bg-gold text-on-gold",
    );
  return (
    <>
      <nav
        aria-label="Quick"
        data-main-nav
        className={cn(
          "app-chrome slide-bottom-bar glass-bar fixed inset-x-3.5 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto max-w-3xl rounded-full transition-transform duration-300 focus-within:translate-y-0 lg:hidden",
          hidden && "translate-y-[calc(100%+1.5rem)]",
        )}
      >
        <div className="flex px-2 py-1">
          {tabs.map((item, index) => {
            const active = sectionActive(path, item);
            return (
              <Link
                key={item.label}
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
                    <Count value={item.count} />
                  </span>
                </span>
                {item.short}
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
