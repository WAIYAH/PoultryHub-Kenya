import { Outlet, redirect } from "react-router";

import {
  AdminGate,
  AdminPageAccess,
  AdminShell,
  AdminTopbar,
  adminRoleOf,
  navFor,
  useAdminRole,
} from "@/features/admin";
import { signInPath } from "@/features/auth";
import { getServices } from "@/services";

import type { Route } from "./+types/admin-layout";

/**
 * Signed-out visitors sign in first; customers get the access-denied page (ARCHITECTURE.md §7.7).
 * UX only: every admin read and write is checked again by the data source (RLS from Phase 5).
 */
export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  const session = await getServices().auth.getSession();
  if (!session) {
    const url = new URL(request.url);
    throw redirect(signInPath(`${url.pathname}${url.search}`));
  }
  const role = adminRoleOf(session.user.roles);
  if (role === null) throw redirect("/access-denied");
  return { role };
}

function AdminChrome() {
  const role = useAdminRole();
  return (
    <AdminShell groups={navFor(role)} topbar={<AdminTopbar role={role} />}>
      <AdminPageAccess>
        <Outlet />
      </AdminPageAccess>
    </AdminShell>
  );
}

export default function AdminLayout({ loaderData }: Route.ComponentProps) {
  return (
    <AdminGate initialRole={loaderData.role}>
      <AdminChrome />
    </AdminGate>
  );
}
