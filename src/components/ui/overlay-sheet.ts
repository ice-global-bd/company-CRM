"use client";
import { type PointerEvent, useRef, useState } from "react";

const CLOSE_AFTER = 90;

/** Swipe down on a bottom sheet's grab area to close it. Touch and pen only. */
export function useSwipeDown(onClose: () => void) {
  const from = useRef<number | null>(null);
  const [offset, setOffset] = useState(0);
  const end = () => {
    if (from.current === null) return;
    from.current = null;
    if (offset > CLOSE_AFTER) onClose();
    setOffset(0);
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
