// The seam between the admin UI and its data (ADR-016). Admin pages depend only on these
// interfaces: the mock implementation runs the Phase 2C dashboard on SAMPLE data, and Phase 5
// implements the same contract on Supabase, where RLS and function checks enforce each role.
// Imported only by admin code (src/features/admin, admin routes), never by public pages (R16).
//
// The contract grows module by module: C1 covers the shell (notifications, command palette);
// operations, catalogue, analytics and documents add their services in C2–C5.
// Every method rejects with an AppError: UNAUTHENTICATED without a session, FORBIDDEN for a
// customer or for a staff member asking for an admin-only record.
import type { AdminNotificationFeed, AdminSearchResults } from "@/types/admin";

export interface AdminNotificationService {
  /**
   * Newest first (ADM-17): new orders, low stock and new messages, plus payments needing review
   * for admins. `unread` compares each item with when this team member last opened the list.
   */
  list(): Promise<AdminNotificationFeed>;
  /** Everything up to now counts as seen, for the signed-in team member only. */
  markAllSeen(): Promise<void>;
}

export interface AdminSearchService {
  /**
   * Orders (number, customer name or phone), customers and products for the command palette
   * (ADM-29). At most `limit` of each kind; a query under 2 characters returns nothing.
   */
  search(query: string, limit?: number): Promise<AdminSearchResults>;
}

export interface AdminServices {
  notifications: AdminNotificationService;
  search: AdminSearchService;
}
