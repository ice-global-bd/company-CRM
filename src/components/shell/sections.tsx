"use client";
/** Menu sections and the page tabs inside them. Shared by the sidebar and the phone menu. */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  type BadgeKey,
  helpSection,
  type NavItem,
  type NavSection,
  navSections,
  pages,
  setupSection,
  tabLabels,
} from "@/config/nav";
import { accessFor } from "@/config/roles";
import { usePreferences } from "@/data/preferences";
import { cn } from "@/lib/format";

export type Badges = Partial<Record<BadgeKey, number>>;

export const isActive = (path: string, href: string) => {
  if (href === "/" || href === "/finance") return path === href;
  if (href === "/leads" && path.startsWith("/contacts")) return true;
  if (href === "/clients" && path.startsWith("/clients/requirements"))
    return false;
  return path === href || path.startsWith(`${href}/`);
};

export interface ShownSection extends NavSection {
  /** The pages this person may open. */
  items: NavItem[];
  /** Where the menu link goes. */
  href: string;
  /** Things waiting, added up across its pages. */
  count: number;
}

const inSection = (path: string, section: NavSection) =>
  section.hrefs.some((href) => isActive(path, href)) ||
  (section.also ?? []).some((p) => path === p || path.startsWith(`${p}/`));

/** The section a path belongs to. Daily-work sections win over settings. */
export function sectionFor(path: string) {
  return [...navSections, setupSection, helpSection].find((s) =>
    inSection(path, s),
  );
}

export function useSections(badges: Badges) {
  const { role } = usePreferences();
  const show = (section: NavSection): ShownSection | null => {
    const items = section.hrefs
      .map((href) => pages.find((p) => p.href === href))
      .filter((p): p is NavItem => !!p && accessFor(role, p.module) !== "none");
    if (!items.length) return null;
    return {
      ...section,
      items,
      href: (items[0] as NavItem).href,
      count: items.reduce(
        (n, item) => n + (item.badge ? (badges[item.badge] ?? 0) : 0),
        0,
      ),
    };
  };
  return {
    main: navSections.map(show).filter((s): s is ShownSection => !!s),
    setup: show(setupSection),
    help: show(helpSection),
  };
}

export const sectionActive = (path: string, section: ShownSection) =>
  sectionFor(path)?.label === section.label;

/** Tabs across the top of a page, for sections with more than one page. */
export function SectionTabs({ badges }: { badges: Badges }) {
  const path = usePathname();
  const list = useRef<HTMLUListElement>(null);
  const { main, setup } = useSections(badges);
  // Counts arrive late and widen the tabs, so place the tab again when they do.
  const waiting = main.reduce((n, s) => n + s.count, setup?.count ?? 0);
  // On a narrow screen the open page's tab may start off to the side.
  // biome-ignore lint/correctness/useExhaustiveDependencies: run again on each page
  useEffect(() => {
    const ul = list.current;
    const tab = ul?.querySelector<HTMLElement>("[aria-current]");
    if (ul && tab)
      ul.scrollLeft +=
        tab.getBoundingClientRect().left -
        ul.getBoundingClientRect().left -
        (ul.clientWidth - tab.offsetWidth) / 2;
  }, [path, waiting]);
  const current = [...main, setup].find(
    (s): s is ShownSection => !!s && sectionActive(path, s),
  );
  if (!current || current.items.length < 2) return null;
  const selected = current.items
    .filter((i) => isActive(path, i.href))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return (
    <nav
      aria-label={current.label}
      data-no-slide
      className="mb-4"
    >
      <ul ref={list} className="pill-tabs no-scrollbar">
        {current.items.map((item) => {
          const active = item.href === selected?.href;
          const count = item.badge ? badges[item.badge] : 0;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className="pill-tab flex items-center gap-2"
              >
                <item.icon className="size-4 shrink-0" aria-hidden />
                {tabLabels[item.href] ?? item.label}
                {count ? (
                  <span className="rounded-full bg-page px-1.5 text-[0.8125rem] tabular-nums text-ink-2">
                    {count}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
