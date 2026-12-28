"use client";
/** Menu sections and the page tabs inside them. Shared by the sidebar and the phone menu. */
import Link from "next/link";
import { usePathname } from "next/navigation";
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
  const { main, setup } = useSections(badges);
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
      className="-mx-3.5 mb-4 overflow-x-auto border-b border-line [scrollbar-width:none] px-3.5 md:-mx-5 md:px-5 xl:-mx-8 xl:px-8"
    >
      <ul className="flex min-w-max gap-1">
        {current.items.map((item) => {
          const active = item.href === selected?.href;
          const count = item.badge ? badges[item.badge] : 0;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px flex min-h-11 items-center gap-2 border-b-[3px] px-3 font-semibold",
                  active
                    ? "border-gold text-ink"
                    : "border-transparent text-ink-2 hover:border-line-2 hover:text-ink",
                )}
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
