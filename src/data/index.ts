"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Resource } from "./adapter";
import { createMockAdapter } from "./mock/adapter";
import { usePreferences } from "./preferences";
import type { CrmRecords, ResourceName } from "./types";

/** The single place a data implementation is chosen. Swap for an API adapter later. */
export const crm = createMockAdapter();

export function useList<K extends ResourceName>(name: K) {
  const { forceEmpty, forceError } = usePreferences();
  return useQuery({
    queryKey: [name, "list", forceEmpty, forceError],
    queryFn: async () => (await crm[name].list()).items as CrmRecords[K][],
  });
}

export function useFinanceSummary(range: string) {
  const { forceEmpty, forceError, demoFigures } = usePreferences();
  return useQuery({
    queryKey: ["finance", range, forceEmpty, forceError, demoFigures],
    queryFn: () => crm.finance.summary(range),
  });
}

export type SaveInput<T> =
  | { id: string; patch: Partial<T> }
  | { create: Omit<T, "id"> & { id?: string } };

/** Create or update a record in memory. Resolves only after the adapter confirms. */
export function useSave<K extends ResourceName>(name: K) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (
      input: SaveInput<CrmRecords[K]>,
    ): Promise<CrmRecords[K]> => {
      const resource = crm[name] as unknown as Resource<CrmRecords[K]>;
      return "create" in input
        ? resource.create(input.create)
        : resource.update(input.id, input.patch);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: [name] }),
  });
}
