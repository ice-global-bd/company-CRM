"use client";
import { useRef, useState } from "react";
import { setPreferences, usePreferences } from "@/data/preferences";

type Widths = Record<string, number>;

export const TABLE_COLUMN = { min: 80, max: 640, fallback: 160 };

/**
 * Table column widths. A table stays automatic until the first resize; then
 * every visible column is measured and held, so only the dragged one changes.
 */
export function useColumnWidths(table: string) {
  const { tableWidths } = usePreferences();
  const [live, setLive] = useState<Widths | null>(null);
  const head = useRef<HTMLTableRowElement>(null);
  const saved: Widths | undefined = tableWidths[table];
  const widths = live ?? saved;

  const measured = (): Widths =>
    Object.fromEntries(
      [...(head.current?.querySelectorAll<HTMLElement>("[data-column]") ?? [])]
        .map((th) => [th.dataset.column, th.getBoundingClientRect().width])
        .map(([id, width]) => [id, Math.round(width as number)]),
    );

  const save = (next: Widths | undefined) => {
    const all = { ...tableWidths };
    if (next) all[table] = next;
    else delete all[table];
    setPreferences({ tableWidths: all });
    setLive(null);
  };

  return {
    head,
    widths,
    resize: (id: string, width: number) => {
      const base = widths ?? measured();
      setLive({ ...base, [id]: width });
    },
    /** An undefined width returns the whole table to automatic sizing. */
    commit: (id: string, width: number | undefined) =>
      save(
        width === undefined
          ? undefined
          : { ...(widths ?? measured()), [id]: width },
      ),
    reset: () => save(undefined),
  };
}
