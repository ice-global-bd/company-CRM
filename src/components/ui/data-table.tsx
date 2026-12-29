"use client";
import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type RowSelectionState,
  type SortingState,
  useReactTable,
  type VisibilityState,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Rows3,
  Search,
  X,
} from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { type MouseEvent, type ReactNode, useState } from "react";
import { isLive } from "@/config/env";
import { setPreferences, usePreferences } from "@/data/preferences";
import { cn } from "@/lib/format";
import { Button, IconButton } from "./button";
import { FilterSelect } from "./card";
import { ColumnResizer } from "./column-resizer";
import { EmptyState } from "./states";
import { TABLE_COLUMN, useColumnWidths } from "./use-column-widths";

export interface Column<T> {
  id: string;
  header: string;
  /** Plain value used for sorting, searching and filtering. */
  value: (row: T) => string | number;
  cell?: (row: T) => ReactNode;
  filter?: boolean;
  align?: "right";
  hidden?: boolean;
}

export function DataTable<T extends { id: string }>({
  label,
  rows,
  columns,
  onOpen,
  rowActions,
  bulkActions,
  empty,
  toolbar,
  pageSize = 10,
  isUrgent,
}: {
  label: string;
  rows: T[];
  columns: Column<T>[];
  onOpen?: (row: T) => void;
  rowActions?: (row: T) => ReactNode;
  bulkActions?: (rows: T[], clear: () => void) => ReactNode;
  empty?: string;
  toolbar?: ReactNode;
  pageSize?: number;
  /** Rows that need attention now are filled red. Say why in a cell too. */
  isUrgent?: (row: T) => boolean;
}) {
  const { compact } = usePreferences();
  const sizing = useColumnWidths(label);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [visibility, setVisibility] = useState<VisibilityState>(() =>
    Object.fromEntries(
      columns.filter((c) => c.hidden).map((c) => [c.id, false]),
    ),
  );
  const [selection, setSelection] = useState<RowSelectionState>({});
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize });

  const filtered = rows.filter((row) =>
    columns.every(
      (c) => !filters[c.id] || String(c.value(row)) === filters[c.id],
    ),
  );
  const defs: ColumnDef<T>[] = columns.map((c) => ({
    id: c.id,
    header: c.header,
    accessorFn: c.value,
    cell: ({ row }) =>
      c.cell ? c.cell(row.original) : c.value(row.original) || "—",
  }));

  const table = useReactTable({
    data: filtered,
    columns: defs,
    state: {
      sorting,
      globalFilter: search,
      columnVisibility: visibility,
      rowSelection: selection,
      pagination,
    },
    getRowId: (row) => row.id,
    autoResetPageIndex: false,
    globalFilterFn: (row, _id, term) =>
      columns.some((c) =>
        String(c.value(row.original))
          .toLowerCase()
          .includes(String(term).toLowerCase()),
      ),
    getColumnCanGlobalFilter: () => true,
    onSortingChange: setSorting,
    onColumnVisibilityChange: setVisibility,
    onRowSelectionChange: setSelection,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const total = table.getFilteredRowModel().rows.length;
  const pages = Math.max(table.getPageCount(), 1);
  if (pagination.pageIndex >= pages)
    setPagination((p) => ({ ...p, pageIndex: pages - 1 }));
  const visible = table.getRowModel().rows;
  const selected = table.getSelectedRowModel().rows.map((r) => r.original);
  const byId = new Map(columns.map((c) => [c.id, c]));
  const active = Object.entries(filters).filter(([, v]) => v);
  const reset = () => setPagination((p) => ({ ...p, pageIndex: 0 }));
  const fixed = sizing.widths;
  /** Anywhere on a row opens it, unless a control was used or text was being selected. */
  const openFromRow = (e: MouseEvent<HTMLElement>, row: T) => {
    const target = e.target as HTMLElement;
    if (
      !target.closest("button, a, input, select, label, summary, [role=menu]") &&
      e.currentTarget.contains(target) &&
      !window.getSelection()?.toString()
    )
      onOpen?.(row);
  };
  const widthOf = (id: string) => fixed?.[id] ?? TABLE_COLUMN.fallback;
  const totalWidth = fixed
    ? table
        .getVisibleLeafColumns()
        .reduce(
          (sum, c) => sum + widthOf(c.id),
          (bulkActions ? 40 : 0) + (rowActions ? widthOf("_actions") : 0),
        )
    : 0;

  return (
    <div className="min-w-0 rounded-card border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
        <label className="relative min-w-44 flex-1 max-sm:basis-full sm:max-w-72">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-2"
            aria-hidden
          />
          <span className="sr-only">Search {label}</span>
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              reset();
            }}
            placeholder={`Search ${label}…`}
            className="control !min-h-9 !pl-8"
          />
        </label>
        {columns.some((c) => c.filter) ? (
          <div className="swipe-row max-lg:basis-full max-lg:gap-2 lg:contents">
            {columns
              .filter((c) => c.filter)
              .map((c) => (
                <FilterSelect
                  key={c.id}
                  label={c.header}
                  value={filters[c.id] ?? ""}
                  options={[...new Set(rows.map((r) => String(c.value(r))))]
                    .filter(Boolean)
                    .sort()}
                  onChange={(v) => {
                    setFilters((f) => ({ ...f, [c.id]: v }));
                    reset();
                  }}
                />
              ))}
          </div>
        ) : null}
        <div className="ml-auto flex items-center gap-1">
          {toolbar}
          {fixed ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={sizing.reset}
              className="max-md:hidden"
            >
              Reset column widths
            </Button>
          ) : null}
          <IconButton
            label={compact ? "Comfortable rows" : "Compact rows"}
            icon={Rows3}
            onClick={() => setPreferences({ compact: !compact })}
            className="max-md:hidden"
          />
          <DropdownMenu.Root modal={false}>
            <DropdownMenu.Trigger asChild>
              <IconButton
                label="Choose columns"
                icon={Columns3}
                className="max-md:hidden"
              />
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                className="z-60 max-h-[60vh] overflow-y-auto rounded-card border border-line bg-surface p-1 shadow-overlay"
              >
                {table.getAllLeafColumns().map((c) => (
                  <DropdownMenu.CheckboxItem
                    key={c.id}
                    checked={c.getIsVisible()}
                    onCheckedChange={(v) => c.toggleVisibility(!!v)}
                    onSelect={(e) => e.preventDefault()}
                    className="flex min-h-9 cursor-pointer items-center gap-2 rounded-control px-3 text-xs outline-none data-highlighted:bg-pale"
                  >
                    <span className="w-4">{c.getIsVisible() ? "✓" : ""}</span>
                    {byId.get(c.id)?.header}
                  </DropdownMenu.CheckboxItem>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      </div>
      {active.length ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
          {active.map(([key, value]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilters((f) => ({ ...f, [key]: "" }))}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-pale px-3 py-1 text-xs font-semibold text-navy"
            >
              {byId.get(key)?.header}: {value}
              <X className="size-3" aria-label="Remove filter" />
            </button>
          ))}
          <Button variant="ghost" size="sm" onClick={() => setFilters({})}>
            Clear all
          </Button>
        </div>
      ) : null}
      {bulkActions && selected.length ? (
        <div className="flex flex-wrap items-center gap-2 bg-pale px-3 py-2 text-xs font-semibold">
          {selected.length} selected{" "}
          {bulkActions(selected, () => setSelection({}))}
        </div>
      ) : null}

      {!visible.length ? (
        <EmptyState
          title={search || active.length ? "No matches" : "Nothing here yet"}
          text={
            search || active.length
              ? "Try a different search or clear the filters."
              : empty
          }
        />
      ) : (
        <>
          <div className="hidden max-h-[70vh] overflow-auto md:block">
            <table
              className={cn(
                "w-full border-collapse text-xs",
                fixed && "table-fixed",
              )}
              style={
                fixed ? { width: totalWidth, minWidth: "100%" } : undefined
              }
            >
              <caption className="sr-only">{label}</caption>
              <thead className="sticky top-0 z-10 border-b border-line-2 bg-page">
                <tr ref={sizing.head}>
                  {bulkActions ? (
                    <th className="w-10 px-3 py-2 align-middle">
                      <input
                        type="checkbox"
                        className="mx-auto block size-5"
                        aria-label="Select all rows on this page"
                        checked={table.getIsAllPageRowsSelected()}
                        onChange={table.getToggleAllPageRowsSelectedHandler()}
                      />
                    </th>
                  ) : null}
                  {table.getFlatHeaders().map((h) => {
                    const sorted = h.column.getIsSorted();
                    const Icon =
                      sorted === "asc"
                        ? ArrowUp
                        : sorted === "desc"
                          ? ArrowDown
                          : ArrowUpDown;
                    const right = byId.get(h.column.id)?.align === "right";
                    return (
                      <th
                        key={h.id}
                        scope="col"
                        data-column={h.column.id}
                        style={
                          fixed ? { width: widthOf(h.column.id) } : undefined
                        }
                        aria-sort={
                          sorted === "asc"
                            ? "ascending"
                            : sorted === "desc"
                              ? "descending"
                              : "none"
                        }
                        className={cn(
                          "relative whitespace-nowrap px-3 py-1 text-xs font-semibold first:sticky first:left-0 first:bg-page",
                          right ? "text-right" : "text-left",
                        )}
                      >
                        <button
                          type="button"
                          onClick={h.column.getToggleSortingHandler()}
                          className="inline-flex min-h-9 max-w-full cursor-pointer items-center gap-1 overflow-hidden"
                        >
                          {flexRender(
                            h.column.columnDef.header,
                            h.getContext(),
                          )}
                          <Icon
                            className={cn("size-3", !sorted && "opacity-40")}
                            aria-hidden
                          />
                        </button>
                        <ColumnResizer
                          label={byId.get(h.column.id)?.header ?? h.column.id}
                          width={fixed?.[h.column.id]}
                          min={TABLE_COLUMN.min}
                          max={TABLE_COLUMN.max}
                          className="right-0 w-2.5"
                          onResize={(px) => sizing.resize(h.column.id, px)}
                          onCommit={(px) => sizing.commit(h.column.id, px)}
                        />
                      </th>
                    );
                  })}
                  {rowActions ? (
                    <th
                      className="right-0 w-12 bg-page px-2 md:sticky"
                      data-column="_actions"
                      style={fixed ? { width: widthOf("_actions") } : undefined}
                    >
                      <span className="sr-only">Actions</span>
                    </th>
                  ) : null}
                  {/* Takes up any spare room so resized columns keep their width. */}
                  {fixed ? <th aria-hidden /> : null}
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  // biome-ignore lint/a11y/useKeyWithClickEvents: the first cell's button is the keyboard route
                  <tr
                    key={row.id}
                    onClick={(e) => openFromRow(e, row.original)}
                    className={cn(
                      "group border-t border-line hover:bg-pale",
                      onOpen && "cursor-pointer",
                      compact ? "h-10" : "h-[52px]",
                      isUrgent?.(row.original) && "row-urgent",
                    )}
                  >
                    {bulkActions ? (
                      <td className="px-3 align-middle">
                        <input
                          type="checkbox"
                          className="mx-auto block size-5"
                          aria-label="Select row"
                          checked={row.getIsSelected()}
                          onChange={row.getToggleSelectedHandler()}
                        />
                      </td>
                    ) : null}
                    {row.getVisibleCells().map((cell, i) => (
                      <td
                        key={cell.id}
                        className={cn(
                          "px-3 py-1 first:sticky first:left-0 first:bg-surface group-hover:first:bg-pale",
                          fixed
                            ? "overflow-hidden break-words"
                            : "max-w-64 truncate whitespace-nowrap",
                          byId.get(cell.column.id)?.align === "right" &&
                            "text-right tabular-nums",
                        )}
                      >
                        {i === 0 && onOpen ? (
                          <button
                            type="button"
                            onClick={() => onOpen(row.original)}
                            className="cursor-pointer text-left font-semibold text-navy hover:underline"
                          >
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext(),
                            )}
                          </button>
                        ) : (
                          flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext(),
                          )
                        )}
                      </td>
                    ))}
                    {rowActions ? (
                      <td className="row-actions px-2 text-right">
                        {rowActions(row.original)}
                      </td>
                    ) : null}
                    {fixed ? <td aria-hidden /> : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="grid gap-2.5 bg-page p-2.5 sm:grid-cols-2 md:hidden">
            {visible.map((row) => {
              const [first, ...rest] = row.getVisibleCells();
              if (!first) return null;
              return (
                // biome-ignore lint/a11y/useKeyWithClickEvents: the title button is the keyboard route
                <li
                  key={row.id}
                  onClick={(e) => openFromRow(e, row.original)}
                  className={cn(
                    "min-w-0 rounded-card p-3.5",
                    isUrgent?.(row.original)
                      ? "card-urgent"
                      : "bg-surface shadow-card",
                    onOpen && "pressable cursor-pointer",
                  )}
                >
                  <div className="flex items-start gap-2">
                    {bulkActions ? (
                      // Same height as the title button, so both are centred on one line.
                      <span className="flex min-h-11 shrink-0 items-center">
                        <input
                          type="checkbox"
                          aria-label="Select row"
                          checked={row.getIsSelected()}
                          onChange={row.getToggleSelectedHandler()}
                          className="block size-5"
                        />
                      </span>
                    ) : null}
                    <div className="min-w-0 flex-1 font-semibold">
                      {onOpen ? (
                        <button
                          type="button"
                          onClick={() => onOpen(row.original)}
                          className="min-h-11 cursor-pointer text-left text-navy underline-offset-2 hover:underline"
                        >
                          {flexRender(
                            first.column.columnDef.cell,
                            first.getContext(),
                          )}
                        </button>
                      ) : (
                        flexRender(
                          first.column.columnDef.cell,
                          first.getContext(),
                        )
                      )}
                    </div>
                    {rowActions?.(row.original)}
                  </div>
                  <dl className="card-fields mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                    {rest.slice(0, 6).map((cell) => (
                      <div key={cell.id} className="min-w-0 break-words">
                        <dt className="text-xs text-ink-2">
                          {byId.get(cell.column.id)?.header}
                        </dt>
                        <dd>
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext(),
                          )}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {total > pagination.pageSize ? (
        <div className="p-2.5 md:hidden">
          <Button
            className="w-full"
            size="lg"
            onClick={() =>
              setPagination((p) => ({
                pageIndex: 0,
                pageSize: p.pageSize + 10,
              }))
            }
          >
            Show more
          </Button>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2 text-xs text-ink-2">
        <span>
          {total} {total === 1 ? "record" : "records"}
          {isLive ? "" : " · Demo data"}
        </span>
        <div className="flex items-center gap-2 max-md:hidden">
          <label className="flex items-center gap-1">
            Rows
            <select
              value={pagination.pageSize}
              onChange={(e) =>
                setPagination({
                  pageIndex: 0,
                  pageSize: Number(e.target.value),
                })
              }
              className="rounded-control border border-line-3 min-h-9 bg-surface px-2"
            >
              {[...new Set([pageSize, 10, 25, 50])]
                .sort((a, b) => a - b)
                .map((n) => (
                  <option key={n}>{n}</option>
                ))}
            </select>
          </label>
          <IconButton
            label="Previous page"
            icon={ChevronLeft}
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.previousPage()}
          />
          <span>
            {pagination.pageIndex + 1} / {pages}
          </span>
          <IconButton
            label="Next page"
            icon={ChevronRight}
            disabled={!table.getCanNextPage()}
            onClick={() => table.nextPage()}
          />
        </div>
      </div>
    </div>
  );
}
