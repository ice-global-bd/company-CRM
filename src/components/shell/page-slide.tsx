"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Apple-style page slide using the browser's View Transitions (nothing to
 * install). Where a browser lacks them, or the device asks for less motion,
 * links work as normal. Put it once in the CRM layout. Styles: styles/page-slide.css.
 */

/** Ends the wait of the page change in progress; called when the new page is on screen. */
let arrived: (() => void) | null = null;
let current: ViewTransition | null = null;

const clean = (path: string) => path.replace(/\/+$/, "") || "/";

/** By the order of the page tabs or the main menu, back towards a parent page, otherwise forward. */
function direction(path: string, tabs: Element | null) {
  const menu = tabs ?? [...document.querySelectorAll<HTMLElement>("[data-main-nav]")].find(
    (n) => n.offsetHeight,
  );
  const links = [...(menu?.querySelectorAll("a") ?? [])];
  const from = links.findIndex((a) => a.hasAttribute("aria-current"));
  const to = links.findIndex((a) => clean(a.pathname) === path);
  if (from >= 0 && to >= 0) return to <= from ? "back" : "forward";
  return path === "/" || location.pathname.startsWith(`${path}/`)
    ? "back"
    : "forward";
}

/** The link that a plain click would open inside the CRM on another page, or null. */
function linkOf(e: MouseEvent) {
  const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]");
  if (
    !a ||
    e.defaultPrevented ||
    e.button > 0 ||
    e.metaKey ||
    e.ctrlKey ||
    e.shiftKey ||
    e.altKey
  )
    return null;
  if (
    (a.target && a.target !== "_self") ||
    a.hasAttribute("download") ||
    a.closest("[data-no-slide]")
  )
    return null;
  return a.origin === location.origin &&
    clean(a.pathname) !== clean(location.pathname)
    ? a
    : null;
}

export function PageSlide() {
  const router = useRouter();
  const pathname = usePathname();

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs for every page that arrives
  useEffect(() => {
    arrived?.();
    arrived = null;
  }, [pathname]);

  useEffect(() => {
    const root = document.documentElement;
    const click = (e: MouseEvent) => {
      const a = linkOf(e);
      if (
        !a ||
        !document.startViewTransition ||
        matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        return; // the link works as normal
      e.preventDefault();
      arrived?.(); // never leave an earlier change waiting
      const href = a.pathname + a.search + a.hash;
      const path = clean(a.pathname);
      const tabs = a.closest("[data-slide-tabs]");
      root.dataset.slide = direction(path, tabs);
      // Between sibling pages the tabs stay still and only the selected pill moves.
      root.toggleAttribute("data-slide-between-tabs", !!tabs);
      const swap = document.startViewTransition(
        () =>
          new Promise<void>((resolve) => {
            let open = true;
            const end = () => {
              if (!open) return;
              open = false;
              if (!a.hash) window.scrollTo({ top: 0, behavior: "instant" });
              resolve();
            };
            arrived = end;
            router.push(href);
            const begun = performance.now();
            const check = () => {
              if (clean(location.pathname) === path) end();
              else if (performance.now() - begun > 1000) {
                swap.skipTransition(); // very slow: no slide, the page just appears
                end();
              } else window.setTimeout(check, 30);
            };
            window.setTimeout(check, 400);
          }),
      );
      current = swap;
      swap.ready.catch(() => {}); // a skipped slide is not an error
      swap.finished
        .catch(() => {})
        .then(() => {
          if (current !== swap) return;
          delete root.dataset.slide;
          root.removeAttribute("data-slide-between-tabs");
        });
    };

    // Load the page early so the real page slides in: on press, and for the main
    // menu already when the mouse rests on it.
    let rest = 0;
    const early = (e: PointerEvent) => {
      const over = e.type === "pointerover";
      if (over) window.clearTimeout(rest);
      const a = linkOf(e);
      if (
        !a ||
        (over && (e.pointerType !== "mouse" || !a.closest("[data-main-nav]")))
      )
        return;
      const options = { kind: "full" } as unknown as Parameters<
        typeof router.prefetch
      >[1];
      rest = window.setTimeout(
        () => router.prefetch(a.pathname + a.search, options),
        over ? 60 : 0,
      );
    };

    window.addEventListener("click", click, true); // before Next's own links, which would change the page at once
    document.addEventListener("pointerdown", early, { passive: true });
    document.addEventListener("pointerover", early, { passive: true });
    return () => {
      window.removeEventListener("click", click, true);
      document.removeEventListener("pointerdown", early);
      document.removeEventListener("pointerover", early);
      window.clearTimeout(rest);
    };
  }, [router]);

  return null;
}
