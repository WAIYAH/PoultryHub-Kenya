// The admin dashboard (Phase 2C, ADR-016). Imported only by admin routes and the admin layout, so
// none of it reaches public bundles (R16; checked by scripts/check-bundle-budget.mjs).
export { accessFor, adminRoleOf, canSeeRevenue, type AdminAccess, type AdminRole } from "./access";
export { AdminGate, AdminPageAccess, useAdminAccess, useAdminRole } from "./components/admin-gate";
export { AdminShell } from "./components/admin-shell";
export { ADMIN_NAV, navFor, type AdminNavGroup, type AdminNavItem } from "./navigation";
