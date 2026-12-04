// The admin dashboard (Phase 2C, ADR-016). Imported only by admin routes and the admin layout, so
// none of it reaches public bundles (R16; checked by scripts/check-bundle-budget.mjs).
export { accessFor, adminRoleOf, canSeeRevenue, type AdminAccess, type AdminRole } from "./access";
export { AdminGate, AdminPageAccess, useAdminAccess, useAdminRole } from "./components/admin-gate";
export { AdminShell } from "./components/admin-shell";
export { AdminTopbar, RoleBadge } from "./components/admin-topbar";
export { NotificationBell } from "./components/notification-bell";
export { adminKeys, adminQueries } from "./queries";
export { adminCrumbs, type Crumb } from "./shell";
export { ADMIN_NAV, navFor, type AdminNavGroup, type AdminNavItem } from "./navigation";

// UI kit (P2C-07, DESIGN_SYSTEM.md §9.6). Charts come only through ./components/lazy-charts, so
// recharts loads when a chart is shown (ADR-020).
export { ChartCard, type ChartTable, type ChartTableColumn } from "./components/chart-card";
export { ConfirmDialog, type ReasonOptions } from "./components/confirm-dialog";
export {
  DataTable,
  type DataTableColumn,
  type DataTableProps,
  type DataTableSelection,
} from "./components/data-table";
export { DateRangePicker } from "./components/date-range-picker";
export { FormSection, SaveBar, UnsavedChangesGuard } from "./components/form-layout";
export { KpiCard, KpiGrid, Sparkline, type KpiComparison } from "./components/kpi-card";
export {
  ColumnChart,
  RankingChart,
  TrendChart,
  type RankingItem,
  type TrendPoint,
  type ValueFormat,
} from "./components/lazy-charts";
export {
  BulkActionBar,
  FilterBar,
  FilterSelect,
  ListPagination,
  type FilterChip,
} from "./components/list-controls";
export {
  AdminPageHeader,
  DetailHeader,
  DetailLayout,
  DetailPanel,
  type DetailFact,
} from "./components/page-layouts";
export { SavedViewTabs, type SavedView } from "./components/saved-views";
export { changeSentence, describeChange, type Change } from "./lib/change";
export {
  readDateRange,
  writeDateRange,
  type DateRangeChange,
  type DateRangeSelection,
} from "./lib/date-range-params";
export type { ListConfig, SortState } from "./lib/list-params";
export {
  ADMIN_FULFILMENT,
  ADMIN_ORDER_STATUS,
  ADMIN_PAYMENT_METHOD,
  ADMIN_PAYMENT_STATUS,
} from "./lib/order-labels";
export { useDateRange } from "./lib/use-date-range";
export { useListState } from "./lib/use-list-state";
export { useIsDesktop, useMediaQuery } from "./lib/use-media-query";
