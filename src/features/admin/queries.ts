import { queryOptions } from "@tanstack/react-query";

import { getAdminServices } from "@/services/admin";

// The admin's server state (ARCHITECTURE.md §7.2). Everything sits under ["admin"], so a demo
// role switch or sign-out clears it in one call and nothing one role saw leaks to the next.

/** How often the bell checks for news. Realtime replaces this in Phase 5 (ADM-17). */
export const NOTIFICATION_POLL_MS = 60_000;

/** The command palette searches from this many characters (the service returns nothing below). */
export const MIN_SEARCH_LENGTH = 2;

export const adminKeys = {
  all: () => ["admin"] as const,
  notifications: () => ["admin", "notifications"] as const,
  search: (query: string) => ["admin", "search", query] as const,
};

export const adminQueries = {
  notifications: () =>
    queryOptions({
      queryKey: adminKeys.notifications(),
      queryFn: () => getAdminServices().notifications.list(),
      staleTime: 0,
      refetchInterval: NOTIFICATION_POLL_MS,
    }),
  search: (query: string) =>
    queryOptions({
      queryKey: adminKeys.search(query),
      queryFn: () => getAdminServices().search.search(query, 5),
      enabled: query.length >= MIN_SEARCH_LENGTH,
      staleTime: 30_000,
    }),
};
