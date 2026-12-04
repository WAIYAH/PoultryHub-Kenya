// The admin data source (ADR-016). Only admin code imports this file, so admin services, the
// generated SAMPLE history and their fixtures stay out of every public page (R16). Each service
// is its own chunk, loaded on first use like the public mock services (src/services/lazy.ts).
import { getEnv } from "@/lib/env";

import type { AdminServices } from "./admin-contracts";
import { lazyService } from "./lazy";

export type * from "./admin-contracts";

let instance: AdminServices | undefined;

function createMockAdminServices(): AdminServices {
  return {
    notifications: lazyService(
      () => import("./mock/admin/notifications").then((m) => m.createMockNotificationService()),
      { list: true, markAllSeen: true },
    ),
    search: lazyService(
      () => import("./mock/admin/search").then((m) => m.createMockAdminSearchService()),
      { search: true },
    ),
  };
}

function createAdminServices(): AdminServices {
  getEnv(); // fail fast, naming any misconfigured variables
  // Compared against the build-time constant so the unused implementation is tree-shaken.
  if (import.meta.env.VITE_DATA_SOURCE === "supabase") {
    throw new Error("The Supabase admin data source is implemented in Phase 5 (TASKS.md P5).");
  }
  return createMockAdminServices();
}

/** The active admin data source (mock in Phase 2C, Supabase from Phase 5). */
export function getAdminServices(): AdminServices {
  instance ??= createAdminServices();
  return instance;
}
