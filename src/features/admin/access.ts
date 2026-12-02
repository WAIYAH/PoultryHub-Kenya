import { canSeeRevenue, highestRole } from "@/domain/roles";
import type { AppRole } from "@/types/domain";

// Who may open which admin page (ARCHITECTURE.md §6.2). This steers the UI only: menus, the role
// guard and hidden actions. From Phase 5, RLS and function checks enforce the same rules on every
// read and write, so a staff member who edits a URL still gets nothing they shouldn't.

/** "view": the page opens, but its changes (create, edit, void) are admin-only. */
export type AdminAccess = "full" | "view" | "none";

export type AdminRole = AppRole;

/** The overview matches exactly; a prefix rule would open every unknown admin path to staff. */
const OVERVIEW = "/admin";

/**
 * Staff access by path prefix; admins have full access everywhere. The longest matching prefix
 * wins, so `/admin/products` (view) and `/admin/products/new` (none) can differ.
 */
const STAFF_ACCESS: Record<string, AdminAccess> = {
  "/admin/orders": "full",
  "/admin/orders/new": "full", // without the admin discount (ADM-19)
  "/admin/products": "view",
  "/admin/products/new": "none",
  "/admin/categories": "none",
  "/admin/inventory": "full",
  "/admin/customers": "none",
  "/admin/payments": "view",
  "/admin/promotions": "none",
  "/admin/delivery": "view",
  "/admin/content": "none",
  "/admin/blog": "none",
  "/admin/messages": "full",
  "/admin/analytics": "view", // operational tabs, no revenue
  "/admin/reports": "none",
  "/admin/documents": "view", // view and print; voiding is admin-only
  "/admin/quotes": "full", // without discounts
  "/admin/settings": "none",
  "/admin/audit-log": "none",
};

const PREFIXES = Object.keys(STAFF_ACCESS).sort((a, b) => b.length - a.length);

function normalize(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

/** The highest admin role a user holds, or null for customers. */
export const adminRoleOf: (roles: readonly AppRole[]) => AdminRole | null = highestRole;

export { canSeeRevenue };

/** What a role may do on an admin path. Unknown admin paths are admin-only, to fail closed. */
export function accessFor(role: AdminRole | null, pathname: string): AdminAccess {
  if (role === null) return "none";
  if (role === "admin") return "full";
  const path = normalize(pathname);
  if (path === OVERVIEW) return "full"; // operational metrics only; revenue is hidden from staff
  const prefix = PREFIXES.find((p) => path === p || path.startsWith(`${p}/`));
  return prefix === undefined ? "none" : (STAFF_ACCESS[prefix] ?? "none");
}
