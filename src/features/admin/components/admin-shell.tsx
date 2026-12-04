import { Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useState, type ReactNode } from "react";
import { NavLink } from "react-router";

import { LogoMark } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import type { AdminNavGroup, AdminNavItem } from "../navigation";

// Admin chrome (DESIGN_SYSTEM.md §9.5, ADM-01): a sidebar on desktop that folds into an icon rail,
// a sheet on phones and tablets, and a top bar.

const COLLAPSED_KEY = "phk-admin-sidebar-collapsed";

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(COLLAPSED_KEY) === "1";
  } catch {
    return false; // storage unavailable: start expanded
  }
}

function useCollapsedSidebar() {
  const [collapsed, setCollapsed] = useState(readCollapsed);
  function toggle() {
    setCollapsed((current) => {
      try {
        window.localStorage.setItem(COLLAPSED_KEY, current ? "0" : "1");
      } catch {
        // Storage unavailable: the choice lasts until the page reloads.
      }
      return !current;
    });
  }
  return [collapsed, toggle] as const;
}

function NavItemLink({
  item,
  collapsed,
  onNavigate,
}: {
  item: AdminNavItem;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const { label, href, icon: Icon, end } = item;
  const link = (
    <NavLink
      to={href}
      end={end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          "flex min-h-11 items-center gap-3 rounded-md text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
          collapsed ? "justify-center px-0" : "px-3",
          isActive
            ? "bg-white/10 text-white"
            : "text-forest-200 hover:bg-white/10 hover:text-white",
        )
      }
    >
      <Icon aria-hidden="true" className="size-[1.125rem] shrink-0" strokeWidth={1.75} />
      <span className={collapsed ? "sr-only" : undefined}>{label}</span>
    </NavLink>
  );
  if (!collapsed) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

function AdminNav({
  groups,
  collapsed = false,
  onNavigate,
}: {
  groups: AdminNavGroup[];
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Admin" className={cn("flex flex-col", collapsed ? "gap-4" : "gap-6")}>
      {groups.map((group) => (
        <div key={group.label} className="flex flex-col gap-1">
          <p className={collapsed ? "sr-only" : "px-3 text-eyebrow text-forest-200"}>
            {group.label}
          </p>
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => (
              <li key={item.href}>
                <NavItemLink item={item} collapsed={collapsed} onNavigate={onNavigate} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function SidebarBrand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5", compact ? "justify-center" : "px-3")}>
      <LogoMark className="size-9" />
      <span className={compact ? "sr-only" : "flex flex-col leading-tight"}>
        <span className="font-extrabold text-white">PoultryHub</span>
        <span className="text-xs font-semibold text-gold-400">Admin</span>
      </span>
    </div>
  );
}

export function AdminShell({
  groups,
  topbar,
  children,
}: {
  groups: AdminNavGroup[];
  topbar?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [collapsed, toggleCollapsed] = useCollapsedSidebar();
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <div
      className={cn(
        "min-h-dvh bg-cream-50 lg:grid",
        collapsed ? "lg:grid-cols-[4.5rem_1fr]" : "lg:grid-cols-[16rem_1fr]",
      )}
    >
      <aside
        data-surface="dark"
        className={cn(
          "bg-forest-950 max-lg:hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:gap-8 lg:overflow-y-auto lg:py-6",
          collapsed ? "lg:px-2" : "lg:px-3",
        )}
      >
        <SidebarBrand compact={collapsed} />
        <AdminNav groups={groups} collapsed={collapsed} />
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? "Expand the sidebar" : "Collapse the sidebar"}
          aria-expanded={!collapsed}
          className={cn(
            "mt-auto flex min-h-11 items-center gap-3 rounded-md text-sm font-medium text-forest-200 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            collapsed ? "justify-center" : "px-3",
          )}
        >
          <ToggleIcon aria-hidden="true" className="size-[1.125rem]" strokeWidth={1.75} />
          {collapsed ? null : <span aria-hidden="true">Collapse</span>}
        </button>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-white px-2 sm:gap-3 sm:px-4 lg:px-6">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                aria-label="Open admin menu"
              >
                <Menu aria-hidden="true" className="size-6" />
              </Button>
            </SheetTrigger>
            <SheetContent
              data-surface="dark"
              side="left"
              className="w-72 gap-0 border-none bg-forest-950 p-0 text-forest-200"
            >
              <SheetHeader className="px-3 py-5">
                <SheetTitle asChild>
                  <div>
                    <SidebarBrand />
                  </div>
                </SheetTitle>
                <SheetDescription className="sr-only">Admin navigation</SheetDescription>
              </SheetHeader>
              <div className="overflow-y-auto px-3 pb-6">
                <AdminNav groups={groups} onNavigate={() => setOpen(false)} />
              </div>
            </SheetContent>
          </Sheet>
          <div className="min-w-0 flex-1">{topbar}</div>
        </header>
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 px-4 py-6 outline-none sm:px-6 lg:px-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
