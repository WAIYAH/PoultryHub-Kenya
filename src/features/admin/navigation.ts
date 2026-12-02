import {
  BarChart3,
  Boxes,
  CreditCard,
  FileStack,
  FileText,
  FolderTree,
  LayoutDashboard,
  LineChart,
  Megaphone,
  MessageSquare,
  Newspaper,
  Package,
  ReceiptText,
  ScrollText,
  Settings,
  ShoppingCart,
  TicketPercent,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";

import { accessFor, type AdminRole } from "./access";

// The admin's modules (REQUIREMENTS.md §4.8), shared by the sidebar, breadcrumbs and the command
// palette. Each role sees only the pages ARCHITECTURE.md §6.2 opens to it.

export interface AdminNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Match the path exactly (the overview), not as a prefix. */
  end?: boolean;
}

export interface AdminNavGroup {
  label: string;
  items: AdminNavItem[];
}

export const ADMIN_NAV: readonly AdminNavGroup[] = [
  {
    label: "Operations",
    items: [
      { label: "Overview", href: "/admin", icon: LayoutDashboard, end: true },
      { label: "Orders", href: "/admin/orders", icon: ShoppingCart },
      { label: "Quotations", href: "/admin/quotes", icon: ReceiptText },
      { label: "Payments", href: "/admin/payments", icon: CreditCard },
      { label: "Inventory", href: "/admin/inventory", icon: Boxes },
      { label: "Customers", href: "/admin/customers", icon: Users },
      { label: "Messages", href: "/admin/messages", icon: MessageSquare },
    ],
  },
  {
    label: "Catalogue",
    items: [
      { label: "Products", href: "/admin/products", icon: Package },
      { label: "Categories", href: "/admin/categories", icon: FolderTree },
      { label: "Promotions", href: "/admin/promotions", icon: TicketPercent },
      { label: "Delivery", href: "/admin/delivery", icon: Truck },
    ],
  },
  {
    label: "Website",
    items: [
      { label: "Content", href: "/admin/content", icon: Megaphone },
      { label: "Blog", href: "/admin/blog", icon: Newspaper },
      { label: "Policy pages", href: "/admin/content/pages", icon: FileText },
    ],
  },
  {
    label: "Business",
    items: [
      { label: "Analytics", href: "/admin/analytics", icon: LineChart },
      { label: "Reports", href: "/admin/reports", icon: BarChart3 },
      { label: "Documents", href: "/admin/documents", icon: FileStack },
      { label: "Settings", href: "/admin/settings", icon: Settings },
      { label: "Audit log", href: "/admin/audit-log", icon: ScrollText },
    ],
  },
];

/** The navigation a role may use; empty groups are dropped. */
export function navFor(role: AdminRole | null): AdminNavGroup[] {
  return ADMIN_NAV.map((group) => ({
    ...group,
    items: group.items.filter((item) => accessFor(role, item.href) !== "none"),
  })).filter((group) => group.items.length > 0);
}
