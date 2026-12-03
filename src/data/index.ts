"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import type { Resource } from "./adapter";
import { createMockAdapter } from "./mock/adapter";
import { usePreferences } from "./preferences";
import type { CrmRecords, ResourceName } from "./types";

const noSubscribe = () => () => {};

/**
 * Server HTML always shows the loading state. Part of a page can hydrate after
 * another part has already filled the cache, so data is withheld during hydration.
 */
function useAfterHydration<Q extends { data: unknown }>(query: Q): Q {
  const hydrated = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
  return hydrated
    ? query
    : { ...query, data: undefined, isPending: true, isError: false };
}

/** The single place a data implementation is chosen. Swap for an API adapter later. */
export const crm = createMockAdapter();

export function useList<K extends ResourceName>(name: K) {
  const { forceEmpty, forceError } = usePreferences();
  const query = useQuery({
    queryKey: [name, "list", forceEmpty, forceError],
    queryFn: async () => (await crm[name].list()).items as CrmRecords[K][],
  });
  return useAfterHydration(query);
}

export function useFinanceSummary(range: string) {
  const { forceEmpty, forceError, demoFigures } = usePreferences();
  const query = useQuery({
    queryKey: ["finance", range, forceEmpty, forceError, demoFigures],
    queryFn: () => crm.finance.summary(range),
  });
  return useAfterHydration(query);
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
