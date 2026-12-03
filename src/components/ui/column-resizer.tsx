"use client";
import { useRef } from "react";
import { cn } from "@/lib/format";

const STEP = 20;

/**
 * Drag handle on a column's right edge. Arrow keys resize it too, and
 * double-click or Enter asks for the automatic width back. It measures its
 * parent element, which must be the column and be positioned.
 */
export function ColumnResizer({
  label,
  width,
  min,
  max,
  className,
  onResize,
  onCommit,
}: {
  label: string;
  width?: number;
  min: number;
  max: number;
  /** Position of the handle on its column. */
  className: string;
  onResize: (width: number) => void;
  onCommit: (width: number | undefined) => void;
}) {
  const drag = useRef<{ x: number; from: number; to?: number } | null>(null);
  const clamp = (value: number) =>
    Math.round(Math.min(max, Math.max(min, value)));
  const measure = (el: HTMLElement) =>
    el.parentElement?.getBoundingClientRect().width ?? min;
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
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={width ?? min}
      aria-valuetext={width ? `${width} pixels` : "Automatic"}
      tabIndex={0}
      title="Drag to resize. Double-click to reset."
      className={cn(
        "group/resize absolute inset-y-0 z-10 flex cursor-col-resize touch-none justify-center max-md:hidden",
        className,
      )}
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
        className="my-1 w-1 rounded-full bg-line-2 group-hover/resize:bg-navy group-focus-visible/resize:bg-navy group-active/resize:bg-navy"
      />
    </div>
  );
}
