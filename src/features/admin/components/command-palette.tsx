import { useQuery } from "@tanstack/react-query";
import { Command } from "cmdk";
import {
  ClipboardPlus,
  FilePlus2,
  Keyboard,
  PackagePlus,
  Search,
  ShoppingCart,
  Store,
  User,
  type LucideIcon,
} from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";

import { formatDate } from "@/domain/dates";
import { formatKES } from "@/domain/money";

import { accessFor, type AdminRole } from "../access";
import { ADMIN_ORDER_STATUS } from "../lib/order-labels";
import { navFor } from "../navigation";
import { adminQueries, MIN_SEARCH_LENGTH } from "../queries";

// The command palette (ADM-29, DESIGN_SYSTEM.md §9.6): Ctrl/⌘+K or "/" from anywhere in the admin.
// Jump to a page, an order, a customer or a product, or run a quick action. Loaded the first
// time it opens, so cmdk never weighs on the admin's first load. Results the role may not open
// are left out (the service already hides customers from staff).

const SEARCH_DELAY_MS = 200;

interface PaletteAction {
  id: string;
  label: string;
  icon: LucideIcon;
  href?: string;
  run?: () => void;
}

function matches(label: string, query: string) {
  return query === "" || label.toLowerCase().includes(query.toLowerCase());
}

function Item({
  value,
  onSelect,
  icon: Icon,
  children,
  hint,
}: {
  value: string;
  onSelect: () => void;
  icon: LucideIcon;
  children: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <Command.Item
      value={value}
      onSelect={onSelect}
      className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm text-ink-900 data-[selected=true]:bg-forest-50 data-[selected=true]:text-forest-900"
    >
      <Icon aria-hidden="true" className="size-4 shrink-0 text-ink-600" />
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {hint ? <span className="shrink-0 text-xs text-ink-600">{hint}</span> : null}
    </Command.Item>
  );
}

const GROUP_CLASS =
  "px-1 py-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-ink-600 [&_[cmdk-group-heading]]:uppercase";

export default function CommandPalette({
  open,
  onOpenChange,
  role,
  onShowShortcuts,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: AdminRole;
  onShowShortcuts: () => void;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [searchFor, setSearchFor] = useState("");
  const trimmed = query.trim();

  useEffect(() => {
    const timer = setTimeout(() => setSearchFor(trimmed), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [trimmed]);

  const results = useQuery(adminQueries.search(searchFor));
  const searching = trimmed.length >= MIN_SEARCH_LENGTH;
  const canOpen = (href: string) => accessFor(role, href) !== "none";

  function close() {
    onOpenChange(false);
    setQuery("");
  }

  function go(href: string) {
    close();
    void navigate(href);
  }

  const pages = navFor(role)
    .flatMap((group) => group.items)
    .filter((item) => matches(item.label, trimmed));
  const actions: PaletteAction[] = [
    { id: "new-order", label: "New order", icon: ClipboardPlus, href: "/admin/orders/new" },
    { id: "new-quote", label: "New quotation", icon: FilePlus2, href: "/admin/quotes/new" },
    { id: "new-product", label: "New product", icon: PackagePlus, href: "/admin/products/new" },
    { id: "shortcuts", label: "Keyboard shortcuts", icon: Keyboard, run: onShowShortcuts },
    { id: "shop", label: "View the shop", icon: Store, href: "/" },
  ].filter((action) => matches(action.label, trimmed) && (!action.href || canOpen(action.href)));

  const found = searching && results.data?.query === trimmed ? results.data : null;
  const orders = found?.orders.filter((order) => canOpen(`/admin/orders/${order.orderNumber}`));
  const customers = found?.customers.filter((customer) =>
    canOpen(`/admin/customers/${customer.id}`),
  );
  const products = found?.products.filter((product) => canOpen(`/admin/products/${product.id}`));

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        if (next) onOpenChange(true);
        else close();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed top-4 left-1/2 z-50 w-[min(40rem,calc(100%-2rem))] -translate-x-1/2 overflow-hidden rounded-xl bg-white shadow-overlay outline-none sm:top-[12vh]"
        >
          <DialogPrimitive.Title className="sr-only">Search and commands</DialogPrimitive.Title>
          <Command label="Search and commands" shouldFilter={false} loop>
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search aria-hidden="true" className="size-5 shrink-0 text-ink-500" />
              <Command.Input
                value={query}
                onValueChange={setQuery}
                placeholder="Search orders, customers, products or pages"
                maxLength={100}
                className="h-14 min-w-0 flex-1 bg-transparent text-base text-ink-900 outline-none placeholder:text-ink-500"
              />
            </div>
            <Command.List className="max-h-[min(60dvh,28rem)] overflow-y-auto p-1">
              {searching && results.isFetching ? (
                <Command.Loading>
                  <p className="px-3 py-2 text-sm text-ink-600">Searching…</p>
                </Command.Loading>
              ) : null}
              {searching && results.isError ? (
                <p role="alert" className="px-3 py-2 text-sm text-danger">
                  Search isn't available right now. Pages and actions still work.
                </p>
              ) : null}
              <Command.Empty className="px-3 py-6 text-center text-sm text-ink-600">
                {searching && results.isFetching ? null : `No matches for “${trimmed}”.`}
              </Command.Empty>

              {orders && orders.length > 0 ? (
                <Command.Group heading="Orders" className={GROUP_CLASS}>
                  {orders.map((order) => (
                    <Item
                      key={order.orderNumber}
                      value={`order:${order.orderNumber}`}
                      onSelect={() => go(`/admin/orders/${order.orderNumber}`)}
                      icon={ShoppingCart}
                      hint={`${ADMIN_ORDER_STATUS[order.status].label} · ${formatKES(order.totalMinor)}`}
                    >
                      <span className="font-semibold">{order.orderNumber}</span> ·{" "}
                      {order.customerName}
                      <span className="text-ink-600"> · {formatDate(order.placedAt)}</span>
                    </Item>
                  ))}
                </Command.Group>
              ) : null}
              {customers && customers.length > 0 ? (
                <Command.Group heading="Customers" className={GROUP_CLASS}>
                  {customers.map((customer) => (
                    <Item
                      key={customer.id}
                      value={`customer:${customer.id}`}
                      onSelect={() => go(`/admin/customers/${customer.id}`)}
                      icon={User}
                      hint={`${customer.orderCount} ${customer.orderCount === 1 ? "order" : "orders"}`}
                    >
                      {customer.name}
                      {customer.phone ? (
                        <span className="text-ink-600"> · {customer.phone}</span>
                      ) : null}
                    </Item>
                  ))}
                </Command.Group>
              ) : null}
              {products && products.length > 0 ? (
                <Command.Group heading="Products" className={GROUP_CLASS}>
                  {products.map((product) => (
                    <Item
                      key={product.id}
                      value={`product:${product.id}`}
                      onSelect={() => go(`/admin/products/${product.id}`)}
                      icon={PackagePlus}
                      hint={product.categoryName}
                    >
                      {product.name}
                    </Item>
                  ))}
                </Command.Group>
              ) : null}
              {pages.length > 0 ? (
                <Command.Group heading="Pages" className={GROUP_CLASS}>
                  {pages.map((page) => (
                    <Item
                      key={page.href}
                      value={`page:${page.href}`}
                      onSelect={() => go(page.href)}
                      icon={page.icon}
                    >
                      {page.label}
                    </Item>
                  ))}
                </Command.Group>
              ) : null}
              {actions.length > 0 ? (
                <Command.Group heading="Actions" className={GROUP_CLASS}>
                  {actions.map((action) => (
                    <Item
                      key={action.id}
                      value={`action:${action.id}`}
                      onSelect={() => {
                        if (action.href) go(action.href);
                        else {
                          close();
                          action.run?.();
                        }
                      }}
                      icon={action.icon}
                    >
                      {action.label}
                    </Item>
                  ))}
                </Command.Group>
              ) : null}
            </Command.List>
            <p className="hidden border-t border-line px-4 py-2 text-xs text-ink-600 sm:block">
              <kbd className="font-sans font-semibold">↑</kbd>{" "}
              <kbd className="font-sans font-semibold">↓</kbd> to move ·{" "}
              <kbd className="font-sans font-semibold">Enter</kbd> to open ·{" "}
              <kbd className="font-sans font-semibold">Esc</kbd> to close
            </p>
          </Command>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
