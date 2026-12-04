import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, Keyboard, LogOut, Search, Store, Users } from "lucide-react";
import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DEMO_ADMIN, DEMO_STAFF, IS_DEMO } from "@/config/demo";
import { useSession } from "@/features/auth";
import { errorMessage } from "@/lib/errors";
import { notifyError } from "@/lib/notify";
import { getServices } from "@/services";

import type { AdminRole } from "../access";
import { adminKeys } from "../queries";
import { adminCrumbs } from "../shell";
import { KeyboardShortcutsDialog, useAdminShortcuts } from "./keyboard-shortcuts";
import { NotificationBell } from "./notification-bell";

// The admin's top bar (ADM-01, DESIGN_SYSTEM.md §9.6): where you are, search and commands, the
// notification bell and your profile, with the role you're working as.

const loadCommandPalette = () => import("./command-palette");
const CommandPalette = lazy(loadCommandPalette);

/**
 * Fetches the palette's code once the browser is idle after the admin opens, so the first
 * Ctrl+K opens at once and no typed letters are lost while cmdk loads. Public pages never do this.
 */
function usePreloadCommandPalette() {
  useEffect(() => {
    const load = () => void loadCommandPalette();
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(load, { timeout: 5_000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(load, 2_000);
    return () => clearTimeout(timer);
  }, []);
}

const ROLE_LABELS: Record<AdminRole, string> = { admin: "Owner", staff: "Staff" };

export function RoleBadge({ role }: { role: AdminRole }) {
  return <Badge variant={role === "admin" ? "featured" : "info"}>{ROLE_LABELS[role]}</Badge>;
}

function AdminBreadcrumbs() {
  const crumbs = adminCrumbs(useLocation().pathname);
  const current = crumbs.at(-1);
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1.5 text-sm">
        {crumbs.map((crumb, index) => {
          const isCurrent = index === crumbs.length - 1;
          return (
            <li
              key={crumb.href}
              // Phones show only where you are; the trail appears from 640 px.
              className={
                isCurrent
                  ? "flex min-w-0 items-center gap-1.5"
                  : "flex items-center gap-1.5 max-sm:hidden"
              }
            >
              {isCurrent ? (
                <span aria-current="page" className="truncate font-semibold text-ink-900">
                  {current?.label}
                </span>
              ) : (
                <>
                  <Link
                    to={crumb.href}
                    className="rounded-sm whitespace-nowrap text-ink-600 hover:text-ink-900 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    {crumb.label}
                  </Link>
                  <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-ink-400" />
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function initials(name: string): string {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "");
  return letters.join("") || "?";
}

function ProfileMenu({ role, onShowShortcuts }: { role: AdminRole; onShowShortcuts: () => void }) {
  const session = useSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const user = session.status === "ready" ? session.session?.user : undefined;
  const name = user?.fullName ?? "Team member";

  async function run(task: () => Promise<unknown>) {
    setBusy(true);
    // Nothing one role loaded may show to the next (or after signing out).
    queryClient.removeQueries({ queryKey: adminKeys.all() });
    try {
      await task();
    } catch (error) {
      notifyError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  // Demo builds only: become the other demo team member, to see what each role can do (P2C-04).
  const other = role === "admin" ? DEMO_STAFF : DEMO_ADMIN;
  const switchTo = () =>
    run(async () => {
      await getServices().auth.signIn(other);
      await navigate("/admin");
    });
  // The layout's guard sends a signed-out visitor to the sign-in page.
  const signOut = () => run(() => getServices().auth.signOut());

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          aria-label={`Account: ${name}, ${ROLE_LABELS[role]}`}
          disabled={busy}
        >
          <span
            aria-hidden="true"
            className="grid size-8 place-items-center rounded-full bg-forest-900 text-xs font-bold text-white"
          >
            {initials(name)}
          </span>
          <span className="max-w-32 truncate max-md:hidden">{name}</span>
          <ChevronDown aria-hidden="true" className="max-md:hidden" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>
          <span className="flex items-start justify-between gap-2">
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-semibold text-ink-900">{name}</span>
              <span className="truncate text-xs font-normal text-ink-600">{user?.email}</span>
            </span>
            <RoleBadge role={role} />
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="min-h-11">
          <Link to="/">
            <Store aria-hidden="true" />
            View the shop
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem className="min-h-11" onSelect={onShowShortcuts}>
          <Keyboard aria-hidden="true" />
          Keyboard shortcuts
        </DropdownMenuItem>
        {IS_DEMO ? (
          <DropdownMenuItem className="min-h-11" onSelect={() => void switchTo()}>
            <Users aria-hidden="true" />
            {role === "admin" ? "Switch to the demo staff" : "Switch to the demo owner"}
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem className="min-h-11" onSelect={() => void signOut()}>
          <LogOut aria-hidden="true" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AdminTopbar({ role }: { role: AdminRole }) {
  const [paletteOpen, setPaletteOpen] = useState(false);
  // Mounted on first use; its code is fetched in the background beforehand.
  const [paletteUsed, setPaletteUsed] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  usePreloadCommandPalette();

  function openPalette() {
    setPaletteUsed(true);
    setPaletteOpen(true);
  }

  useAdminShortcuts({ role, onPalette: openPalette, onHelp: () => setShortcutsOpen(true) });

  return (
    <div className="flex min-w-0 items-center gap-2">
      <div className="min-w-0 flex-1">
        <AdminBreadcrumbs />
      </div>
      <Button
        variant="outline"
        size="sm"
        onClick={openPalette}
        aria-label="Search and commands (Ctrl K)"
        aria-keyshortcuts="Control+K Meta+K /"
        className="max-md:hidden"
      >
        <Search aria-hidden="true" />
        Search
        <kbd className="rounded border border-line px-1 font-sans text-xs text-ink-600">Ctrl K</kbd>
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={openPalette}
        aria-label="Search and commands"
        className="md:hidden"
      >
        <Search aria-hidden="true" className="size-5" />
      </Button>
      <NotificationBell />
      <ProfileMenu role={role} onShowShortcuts={() => setShortcutsOpen(true)} />
      {paletteUsed ? (
        <Suspense fallback={null}>
          <CommandPalette
            open={paletteOpen}
            onOpenChange={setPaletteOpen}
            role={role}
            onShowShortcuts={() => setShortcutsOpen(true)}
          />
        </Suspense>
      ) : null}
      <KeyboardShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} role={role} />
    </div>
  );
}
