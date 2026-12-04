import type { AppRole } from "@/types/domain";

// Team roles (ARCHITECTURE.md §6.2, ADR-007). Shared by the admin UI and the mock data source,
// which plays the part RLS plays from Phase 5.

/** The highest role a user holds: admin outranks staff. Null for customers. */
export function highestRole(roles: readonly AppRole[]): AppRole | null {
  if (roles.includes("admin")) return "admin";
  if (roles.includes("staff")) return "staff";
  return null;
}

/** Staff never see money totals: revenue, average order value or payment amounts in KPIs. */
export function canSeeRevenue(role: AppRole | null): boolean {
  return role === "admin";
}
