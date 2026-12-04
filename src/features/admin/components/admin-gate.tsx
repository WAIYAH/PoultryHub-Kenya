import { ShieldAlert } from "lucide-react";
import { createContext, use, type ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router";

import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { signInPath, useSession } from "@/features/auth";

import { accessFor, adminRoleOf, type AdminAccess, type AdminRole } from "../access";

// The admin's role guard (P2C-04). It exists for the user experience only: from Phase 5 the
// database refuses anything the role may not see or change, whatever this UI shows.

const AdminRoleContext = createContext<AdminRole | null>(null);

/** The signed-in team member's role. Only valid inside the admin layout. */
export function useAdminRole(): AdminRole {
  const role = use(AdminRoleContext);
  if (role === null) throw new Error("useAdminRole() is only available inside the admin layout.");
  return role;
}

/** What the current role may do on the current page ("view" hides create, edit and void). */
export function useAdminAccess(): AdminAccess {
  return accessFor(useAdminRole(), useLocation().pathname);
}

/**
 * Follows the live session: signing out (or a demo role switch to a customer) leaves the admin at
 * once. `initialRole` comes from the layout's loader, so nothing flashes while the session loads.
 */
export function AdminGate({
  initialRole,
  children,
}: {
  initialRole: AdminRole;
  children: ReactNode;
}) {
  const sessionState = useSession();
  const { pathname, search } = useLocation();

  let role: AdminRole | null = initialRole;
  if (sessionState.status === "ready") {
    if (!sessionState.session) return <Navigate to={signInPath(`${pathname}${search}`)} replace />;
    role = adminRoleOf(sessionState.session.user.roles);
  }
  if (role === null) return <Navigate to="/access-denied" replace />;

  return <AdminRoleContext value={role}>{children}</AdminRoleContext>;
}

/** Shows a page only to roles allowed to open it; others get an explanation inside the shell. */
export function AdminPageAccess({ children }: { children: ReactNode }) {
  if (useAdminAccess() !== "none") return children;
  return (
    <EmptyState
      icon={ShieldAlert}
      title="This page is for the business owner"
      description="Your staff account can't open it. Ask the owner if you need something from here."
      actions={
        <Button asChild>
          <Link to="/admin">Go to the overview</Link>
        </Button>
      }
    />
  );
}
