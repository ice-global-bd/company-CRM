import type { CrmDataAdapter, ListQuery, Resource } from "../adapter";
import { getPreferences } from "../preferences";
import type { CrmRecords, ResourceName } from "../types";
import { demoSummary, fixtures } from "./fixtures";

async function simulate() {
  await new Promise((resolve) =>
    setTimeout(resolve, 300 + Math.random() * 300),
  );
  if (getPreferences().forceError) {
    throw new Error(
      "The demo data source is set to fail. Turn off “Force errors” in developer tools.",
    );
  }
}

let sequence = 1000;

function resource<K extends ResourceName>(name: K): Resource<CrmRecords[K]> {
  type T = CrmRecords[K];
  const rows = () => fixtures[name] as T[];
  const field = (row: T, key: string) =>
    String((row as unknown as Record<string, unknown>)[key] ?? "");
  const find = (id: string) => {
    const hit = rows().find((r) => r.id === id);
    if (!hit) throw new Error("Record not found.");
    return hit;
  };
  return {
    async list(query: ListQuery = {}) {
      await simulate();
      let items = getPreferences().forceEmpty
        ? []
        : rows().map((r) => ({ ...r }));
      const { search, filters, sort } = query;
      if (search)
        items = items.filter((r) =>
          JSON.stringify(r).toLowerCase().includes(search.toLowerCase()),
        );
      for (const [key, value] of Object.entries(filters ?? {})) {
        if (value) items = items.filter((r) => field(r, key) === value);
      }
      if (sort) {
        const direction = sort.direction === "asc" ? 1 : -1;
        items.sort(
          (a, b) =>
            field(a, sort.field).localeCompare(field(b, sort.field)) *
            direction,
        );
      }
      const total = items.length;
      const pageSize = query.pageSize ?? total;
      const page = query.page ?? 1;
      return {
        items: items.slice((page - 1) * pageSize, page * pageSize),
        total,
        page,
        pageSize,
      };
    },
    async get(id) {
      await simulate();
      return { ...find(id) };
    },
    async create(input) {
      await simulate();
      sequence += 1;
      const record = { ...input, id: input.id ?? `${name}-${sequence}` } as T;
      rows().unshift(record);
      return record;
    },
    async update(id, patch) {
      await simulate();
      return { ...Object.assign(find(id), patch) };
    },
  };
}

export function createMockAdapter(): CrmDataAdapter {
  const names = Object.keys(fixtures) as ResourceName[];
  const resources = Object.fromEntries(names.map((n) => [n, resource(n)]));
  return {
    ...(resources as unknown as Omit<CrmDataAdapter, "finance">),
    finance: {
      async summary() {
        await simulate();
        const { demoFigures, forceEmpty } = getPreferences();
        return demoSummary(demoFigures && !forceEmpty);
      },
    },
  };
}
