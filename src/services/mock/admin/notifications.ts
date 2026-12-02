import { formatKES } from "@/domain/money";
import type { AdminNotification } from "@/types/admin";

import type { AdminNotificationService } from "../../admin-contracts";
import { mockRequest } from "../latency";
import { mutateState } from "../state";

import { allOrders, currentState, currentStock, historyFor, requireTeamMember } from "./data";

// The notification bell (ADM-17). There's no notifications table (DATABASE.md): like the Phase 5
// version, the list is derived from orders, payments, stock and messages, and each team member's
// "seen at" time decides what counts as unread.

const NEW_ORDER_WINDOW_MS = 24 * 60 * 60_000;
const MAX_ITEMS = 30;

const SUBJECTS: Record<string, string> = {
  general: "General question",
  order_help: "Help with an order",
  wholesale_quote: "Wholesale quote",
  farm_visit: "Farm visit",
  feedback: "Feedback",
  other: "Other",
};

export function createMockNotificationService(): AdminNotificationService {
  return {
    async list() {
      await mockRequest();
      const state = currentState();
      const member = requireTeamMember(state);
      const seenAt = Date.parse(state.notificationsSeenAt[member.id] ?? "") || 0;
      const now = Date.now();
      const items: Omit<AdminNotification, "unread">[] = [];

      for (const order of allOrders(state)) {
        const placed = Date.parse(order.placedAt);
        if (now - placed > NEW_ORDER_WINDOW_MS) break; // newest first
        if (order.status === "cancelled") continue;
        const how = order.fulfilmentMethod === "delivery" ? "delivery" : "pick-up";
        items.push({
          id: `order:${order.orderNumber}`,
          type: "new_order",
          title: `New order ${order.orderNumber}`,
          detail: `${order.customer.name} · ${formatKES(order.totalMinor)} · ${how}`,
          href: `/admin/orders/${order.orderNumber}`,
          at: order.placedAt,
        });
      }

      // BR-21 decisions (refund or reinstate) are the owner's.
      if (member.role === "admin") {
        for (const order of allOrders(state)) {
          if (!order.needsReview) continue;
          const late = [...order.payments]
            .reverse()
            .find((payment) => payment.status === "succeeded");
          items.push({
            id: `review:${order.orderNumber}`,
            type: "payment_review",
            title: `Payment needs review: ${order.orderNumber}`,
            detail: `${formatKES(late?.amountMinor ?? order.totalMinor)} arrived after the order was cancelled`,
            href: `/admin/orders/${order.orderNumber}`,
            at: late?.at ?? order.placedAt,
          });
        }
      }

      // Low and out-of-stock variants, dated by their latest stock change.
      const lastChange = new Map<string, string>();
      for (const movement of [...historyFor(state).movements, ...state.movements]) {
        lastChange.set(movement.variantId, movement.createdAt);
      }
      for (const { productName, variant, stock } of currentStock(state)) {
        if (stock > variant.lowStockThreshold) continue;
        items.push({
          id: `stock:${variant.id}:${stock === 0 ? "out" : "low"}`,
          type: "low_stock",
          title: `${stock === 0 ? "Out of stock" : "Low stock"}: ${productName}`,
          detail:
            stock === 0
              ? `${variant.name}: none left`
              : `${variant.name}: ${stock} left (alert at ${variant.lowStockThreshold})`,
          href: `/admin/inventory?variant=${variant.id}`,
          at: lastChange.get(variant.id) ?? state.historyEndsAt,
        });
      }

      for (const message of state.contactMessages) {
        if (message.status !== "new") continue;
        items.push({
          id: `message:${message.id}`,
          type: "new_message",
          title: `Message from ${message.name}`,
          detail: SUBJECTS[message.subject] ?? "Message",
          href: "/admin/messages",
          at: message.createdAt,
        });
      }

      const feed = items
        .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
        .slice(0, MAX_ITEMS)
        .map((item) => ({ ...item, unread: Date.parse(item.at) > seenAt }));
      return { items: feed, unreadCount: feed.filter((item) => item.unread).length };
    },

    async markAllSeen() {
      await mockRequest();
      mutateState((state) => {
        const member = requireTeamMember(state);
        state.notificationsSeenAt[member.id] = new Date().toISOString();
      });
    },
  };
}
