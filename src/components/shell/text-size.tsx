"use client";
/**
 * Text size for people who find the text hard to read. Text, spacing and
 * controls are sized in rem, so changing the root size scales the whole page
 * while it still reflows to fit the screen. Remembered on this device.
 */
import { ALargeSmall, Minus, Plus, RotateCcw } from "lucide-react";
import { Popover } from "radix-ui";
import { useEffect, useId } from "react";
import { setPreferences, usePreferences } from "@/data/preferences";
import { cn } from "@/lib/format";
import { textSizeRange } from "./theme-script";

const step = 10;

const clamp = (value: number) =>
  Math.min(textSizeRange.max, Math.max(textSizeRange.min, Math.round(value)));

/** Keeps the page in step with the saved size. */
export function TextSizeSync() {
  const { textSize } = usePreferences();
  useEffect(() => {
    const size = clamp(textSize || 100);
    document.documentElement.style.fontSize = size === 100 ? "" : `${size}%`;
  }, [textSize]);
  return null;
}

/** Minus button, slider, plus button and reset. Used in the top bar and the phone menu. */
export function TextSizeSlider({ className }: { className?: string }) {
  const id = useId();
  const { textSize } = usePreferences();
  const size = clamp(textSize || 100);
  const set = (value: number) => setPreferences({ textSize: clamp(value) });
  const round =
    "flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line-2 bg-surface text-navy hover:bg-pale disabled:cursor-default disabled:opacity-40";
  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="font-semibold">
          Text size
        </label>
        <output htmlFor={id} className="tabular-nums text-ink-2">
          {size}%
        </output>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className={round}
          onClick={() => set(size - step)}
          disabled={size <= textSizeRange.min}
          aria-label="Smaller text"
          title="Smaller text"
        >
          <Minus className="size-4" aria-hidden />
        </button>
        <input
          id={id}
          type="range"
          min={textSizeRange.min}
          max={textSizeRange.max}
          step={5}
          value={size}
          onChange={(e) => set(Number(e.target.value))}
          aria-valuetext={`${size} percent`}
          className="h-11 min-w-0 flex-1 cursor-pointer accent-navy"
        />
        <button
          type="button"
          className={round}
          onClick={() => set(size + step)}
          disabled={size >= textSizeRange.max}
          aria-label="Bigger text"
          title="Bigger text"
        >
          <Plus className="size-4" aria-hidden />
        </button>
      </div>
      <div className="flex items-center justify-between gap-2 text-[0.8125rem] text-ink-2">
        <span aria-hidden className="text-[0.8125rem]">
          A
        </span>
        <button
          type="button"
          onClick={() => set(100)}
          disabled={size === 100}
          className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-control px-2 font-semibold text-navy underline disabled:cursor-default disabled:no-underline disabled:opacity-50"
        >
          <RotateCcw className="size-3.5" aria-hidden />
          Normal size
        </button>
        <span aria-hidden className="text-[1.25rem] leading-none">
          A
        </span>
      </div>
    </div>
  );
}

/** Top-bar button that opens the slider. */
export function TextSizeButton({ className }: { className?: string }) {
  const { textSize } = usePreferences();
  const changed = clamp(textSize || 100) !== 100;
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label="Text size"
          title="Text size"
          className={cn(
            "relative inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-control text-navy hover:bg-pale pointer-coarse:size-11",
            className,
          )}
        >
          <ALargeSmall className="size-5" aria-hidden />
          {changed ? (
            <span
              className="absolute right-1 top-1 size-2 rounded-full bg-gold"
              aria-hidden
            />
          ) : null}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={6}
          className="z-60 w-[min(20rem,calc(100vw-24px))] rounded-card border border-line bg-surface p-4 shadow-overlay"
        >
          <TextSizeSlider />
          <p className="mt-2 text-[0.8125rem] text-ink-2">
            Makes everything bigger or smaller on this device.
          </p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
