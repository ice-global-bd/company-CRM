"use client";
import { useRef } from "react";

export const MIN_COLUMN = 200;
export const MAX_COLUMN = 560;
const STEP = 20;

const clamp = (width: number) =>
  Math.round(Math.min(MAX_COLUMN, Math.max(MIN_COLUMN, width)));

/**
 * Drag handle on a board column's right edge. Arrow keys resize it too,
 * and double-click or Enter returns it to the automatic width.
 */
export function ColumnResizer({
  label,
  width,
  onResize,
  onCommit,
}: {
  label: string;
  width?: number;
  onResize: (width: number) => void;
  onCommit: (width: number | undefined) => void;
}) {
  const drag = useRef<{ x: number; from: number; to?: number } | null>(null);
  const measure = (el: HTMLElement) =>
    el.parentElement?.getBoundingClientRect().width ?? MIN_COLUMN;
  const end = () => {
    if (drag.current?.to !== undefined) onCommit(drag.current.to);
    drag.current = null;
  };
  return (
    // biome-ignore lint/a11y/useSemanticElements: a focusable separator is a widget, which <hr> is not
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={`Resize ${label} column`}
      aria-valuemin={MIN_COLUMN}
      aria-valuemax={MAX_COLUMN}
      aria-valuenow={width ?? 240}
      aria-valuetext={width ? `${width} pixels` : "Automatic"}
      tabIndex={0}
      title="Drag to resize. Double-click to reset."
      className="group absolute inset-y-0 -right-2.5 z-10 flex w-4 cursor-col-resize touch-none justify-center max-md:hidden"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, from: measure(e.currentTarget) };
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        drag.current.to = clamp(drag.current.from + e.clientX - drag.current.x);
        onResize(drag.current.to);
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onDoubleClick={() => onCommit(undefined)}
      onKeyDown={(e) => {
        if (e.key === "Enter") return onCommit(undefined);
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        const by = e.key === "ArrowLeft" ? -STEP : STEP;
        onCommit(clamp((width ?? measure(e.currentTarget)) + by));
      }}
    >
      <span
        aria-hidden
        className="my-1 w-1 rounded-full bg-line-2 group-hover:bg-navy group-focus-visible:bg-navy group-active:bg-navy"
      />
    </div>
  );
}
