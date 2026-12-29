"use client";
import { type PointerEvent, useLayoutEffect, useRef, useState } from "react";

const CLOSE_AFTER = 90;
/** A little longer than the closing animations in overlay-motion.css. */
const LEAVE_MS = 240;

/**
 * Most dialogs are removed from the page the moment they close, which leaves
 * nothing to animate. This puts a lifeless copy in their place to play the exit.
 */
export function useLeaveMotion() {
  const scrim = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(
    () => () => {
      if (!matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
      for (const node of [scrim.current, panel.current]) {
        // Already playing its own exit.
        if (!node || node.dataset.state !== "open") continue;
        const copy = node.cloneNode(true) as HTMLElement;
        copy.dataset.state = "closed";
        copy.inert = true;
        copy.removeAttribute("role");
        copy.style.pointerEvents = "none";
        const fields = "input:not([type=file]), select, textarea";
        const from = node.querySelectorAll<HTMLInputElement>(fields);
        copy.querySelectorAll<HTMLInputElement>(fields).forEach((field, i) => {
          field.value = from[i]?.value ?? "";
        });
        for (const e of [copy, ...copy.querySelectorAll("[id]")])
          e.removeAttribute("id");
        const scrolled = panel.current?.lastElementChild?.scrollTop ?? 0;
        queueMicrotask(() => {
          // Still there: React only re-ran the effect (development mode).
          if (node.isConnected) return;
          document.body.append(copy);
          if (copy.lastElementChild) copy.lastElementChild.scrollTop = scrolled;
          setTimeout(() => copy.remove(), LEAVE_MS);
        });
      }
    },
    [],
  );
  return { scrim, panel };
}

/** Swipe down on a bottom sheet's grab area to close it. Touch and pen only. */
export function useSwipeDown(onClose: () => void) {
  const from = useRef<number | null>(null);
  const [offset, setOffset] = useState(0);
  const end = () => {
    if (from.current === null) return;
    from.current = null;
    if (offset <= CLOSE_AFTER) return setOffset(0);
    onClose();
    // Reset after it has slid away, so it does not jump back up first.
    setTimeout(() => setOffset(0), LEAVE_MS);
  };
  return {
    style: offset ? { translate: `0 ${offset}px` } : undefined,
    handlers: {
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        if (e.pointerType === "mouse") return;
        from.current = e.clientY;
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        if (from.current !== null)
          setOffset(Math.max(0, e.clientY - from.current));
      },
      onPointerUp: end,
      onPointerCancel: () => {
        from.current = null;
        setOffset(0);
      },
    },
  };
}
