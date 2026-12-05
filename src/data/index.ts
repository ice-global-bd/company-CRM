"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { isLive } from "@/config/env";
import type { CrmActions, Resource } from "./adapter";
import { createApiAdapter } from "./api/adapter";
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

/** The single place a data implementation is chosen. */
export const crm = isLive ? createApiAdapter() : createMockAdapter();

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

/**
 * Create or update a record. Resolves only after the adapter confirms. One save
 * can change other records too, so everything on screen is read again.
 */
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
    onSettled: () => client.invalidateQueries(),
  });
}

/** Runs an action, then reads everything again. */
export function useAction() {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: (work: (actions: CrmActions) => Promise<unknown>) =>
      work(crm.actions),
    onSettled: () => client.invalidateQueries(),
  });
  return {
    isPending: mutation.isPending,
    run: <R>(work: (actions: CrmActions) => Promise<R>) =>
      mutation.mutateAsync(work) as Promise<R>,
  };
}
