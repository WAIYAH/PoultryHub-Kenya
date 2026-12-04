import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  Boxes,
  CreditCard,
  MessageSquare,
  ShoppingCart,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDateTime } from "@/domain/dates";
import { cn } from "@/lib/utils";
import { getAdminServices } from "@/services/admin";
import type { AdminNotification, AdminNotificationType } from "@/types/admin";

import { adminKeys, adminQueries } from "../queries";

// The bell (ADM-17, DESIGN_SYSTEM.md §9.6): a count of unread items and the list grouped by type.
// It polls in mock mode; Phase 5 swaps polling for Realtime.

const GROUPS: readonly { type: AdminNotificationType; label: string; icon: LucideIcon }[] = [
  { type: "new_order", label: "New orders", icon: ShoppingCart },
  { type: "payment_review", label: "Payments to review", icon: CreditCard },
  { type: "low_stock", label: "Low stock", icon: Boxes },
  { type: "new_message", label: "Messages", icon: MessageSquare },
];

function NotificationItem({
  item,
  onNavigate,
}: {
  item: AdminNotification;
  onNavigate: () => void;
}) {
  return (
    <li>
      <Link
        to={item.href}
        onClick={onNavigate}
        className={cn(
          "flex flex-col gap-0.5 rounded-md px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
          item.unread ? "bg-forest-50 hover:bg-forest-100" : "hover:bg-accent",
        )}
      >
        <span className="flex items-start gap-2 font-semibold text-ink-900">
          {item.unread ? (
            <>
              <span
                aria-hidden="true"
                className="mt-1.5 size-2 shrink-0 rounded-full bg-forest-700"
              />
              <span className="sr-only">New: </span>
            </>
          ) : null}
          {item.title}
        </span>
        <span className="text-ink-700">{item.detail}</span>
        <span className="text-xs text-ink-600">{formatDateTime(item.at)}</span>
      </Link>
    </li>
  );
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const feed = useQuery(adminQueries.notifications());
  const markSeen = useMutation({
    mutationFn: () => getAdminServices().notifications.markAllSeen(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminKeys.notifications() }),
  });

  const unread = feed.data?.unreadCount ?? 0;
  const items = feed.data?.items ?? [];
  const label = unread > 0 ? `Notifications, ${unread} unread` : "Notifications";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={label} className="relative">
          <Bell aria-hidden="true" className="size-5" />
          {unread > 0 ? (
            <span
              aria-hidden="true"
              className="absolute top-1 right-1 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-[0.6875rem] font-bold text-white"
            >
              {unread > 99 ? "99+" : unread}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="max-h-(--radix-popover-content-available-height) overflow-y-auto"
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-ink-900">Notifications</h2>
            {unread > 0 ? (
              <Button
                variant="link"
                size="sm"
                onClick={() => markSeen.mutate()}
                disabled={markSeen.isPending}
              >
                Mark all as seen
              </Button>
            ) : null}
          </div>
          {feed.isPending ? (
            <p className="text-sm text-ink-600">Loading…</p>
          ) : feed.isError ? (
            <p role="alert" className="text-sm text-danger">
              We couldn't load notifications.{" "}
              <button
                type="button"
                className="font-semibold underline"
                onClick={() => void feed.refetch()}
              >
                Try again
              </button>
            </p>
          ) : items.length === 0 ? (
            <p className="text-sm text-ink-600">
              Nothing new. New orders, low stock and messages appear here.
            </p>
          ) : (
            GROUPS.map(({ type, label: groupLabel, icon: Icon }) => {
              const group = items.filter((item) => item.type === type);
              if (group.length === 0) return null;
              return (
                <section key={type} aria-label={groupLabel} className="flex flex-col gap-1">
                  <h3 className="flex items-center gap-2 px-1 text-xs font-semibold tracking-wide text-ink-600 uppercase">
                    <Icon aria-hidden="true" className="size-3.5" />
                    {groupLabel}
                  </h3>
                  <ul className="flex flex-col gap-1">
                    {group.map((item) => (
                      <NotificationItem
                        key={item.id}
                        item={item}
                        onNavigate={() => setOpen(false)}
                      />
                    ))}
                  </ul>
                </section>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
