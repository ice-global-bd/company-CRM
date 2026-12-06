import type { CrmRecords, Money, ResourceName } from "../types";
import type { CrmActions } from "./actions";

export type * from "./actions";

export interface ListQuery {
  search?: string;
  filters?: Record<string, string>;
  sort?: { field: string; direction: "asc" | "desc" };
  page?: number;
  pageSize?: number;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Resource<T extends { id: string }> {
  list(query?: ListQuery): Promise<Page<T>>;
  get(id: string): Promise<T>;
  create(input: Omit<T, "id"> & { id?: string }): Promise<T>;
  update(id: string, patch: Partial<T>): Promise<T>;
}

/** Totals are supplied by the data source. The UI never calculates accounting figures. */
export interface FinanceSummary {
  received: Money | null;
  outstanding: Money | null;
  expenses: Money | null;
  refunds: Money | null;
  net: Money | null;
  forecast: Money | null;
  movement: { label: string; received: number; expenses: number }[];
}

export type CrmDataAdapter = {
  [K in ResourceName]: Resource<CrmRecords[K]>;
} & {
  finance: { summary(range: string): Promise<FinanceSummary> };
  actions: CrmActions;
};
