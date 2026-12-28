"use client";
import { useEffect } from "react";

const TAB = ".pill-tabs.quiet .pill-tab";
const on = (tab: Element) =>
  tab.matches(
    '[data-state="active"], [aria-pressed="true"], [aria-selected="true"]',
  );

/** What a switch controls: its own tab panel, or else everything laid out below it. */
function contentOf(row: Element) {
  const panel = row.parentElement?.querySelector(
    ':scope > [role="tabpanel"][data-state="active"]',
  );
  if (panel) return [panel];
  const bottom = row.getBoundingClientRect().bottom;
  for (
    let el: Element | null = row;
    el && !el.matches("main, [role=dialog]");
    el = el.parentElement
  ) {
    const parent = el.parentElement && getComputedStyle(el.parentElement);
    // Buttons beside the switch may wrap under it on a phone; they are not its content.
    if (parent?.display === "flex" && parent.flexDirection === "row") continue;
    const below: Element[] = [];
    for (let s = el.nextElementSibling; s; s = s.nextElementSibling)
      if (s.getBoundingClientRect().top >= bottom - 1) below.push(s);
    if (below.length) return below;
  }
  return [];
}

/**
 * Switches inside a page (tabs, views, filters): the new content slides in from the side
 * of the chosen tab. The pill itself glides by CSS (globals.css). It watches the page, so
 * every switch gets it, by mouse or keyboard, and it never holds up a click. Put
 * data-no-slide around a switch that does not change what is below it.
 */
export function SwitchMotion() {
  useEffect(() => {
    // Runs after React's update and before the browser paints, so nothing flashes.
    const watch = new MutationObserver((records) => {
      const tabs = new Set(
        records.map((r) => r.target as Element).filter((t) => t.matches(TAB)),
      );
      for (const tab of tabs) {
        const row = tab.closest(".pill-tabs");
        if (!row || !on(tab)) continue;
        const all = [...row.querySelectorAll(".pill-tab")];
        const from = all.findIndex((t) => t !== tab && tabs.has(t));
        if (from < 0) continue;
        const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
        // On a phone the chosen tab may be half hidden at the edge of the row.
        const box = tab.getBoundingClientRect();
        const rowBox = row.getBoundingClientRect();
        row.scrollBy({
          left: box.left + box.width / 2 - rowBox.left - rowBox.width / 2,
          behavior: still ? "instant" : "smooth",
        });
        if (still || row.closest("[data-no-slide]")) continue;
        const side = all.indexOf(tab) > from ? 1 : -1;
        for (const el of contentOf(row))
          el.animate(
            [
              { opacity: 0, transform: `translateX(${side * 56}px)` },
              { opacity: 1, transform: "none" },
            ],
            { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
          );
      }
    });
    watch.observe(document.body, {
      subtree: true,
      attributeFilter: ["data-state", "aria-pressed", "aria-selected"],
    });
    return () => watch.disconnect();
  }, []);
  return null;
}
