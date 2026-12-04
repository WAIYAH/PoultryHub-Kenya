import { describe, expect, it } from "vitest";

import { isValidQuantity } from "@/domain/units";
import type { InventoryReason } from "@/types/admin";

import { products } from "./catalog";
import { generateHistory, HISTORY_DAYS, HISTORY_FIRST_ORDER_SEQ } from "./history";

// The SAMPLE history must obey the same rules as the real database (P2C-03), or the admin screens
// would be built against data the backend can never produce. Two fixed end times keep this
// deterministic: a Tuesday morning, and a December evening for the seasonal lift.
const ENDS = ["2026-12-01T07:15:00.000Z", "2026-12-20T17:40:00.000Z"] as const;
const histories = ENDS.map((end) => ({ end, history: generateHistory(end) }));

const variants = new Map(
  products.flatMap((product) => product.variants.map((variant) => [variant.id, variant] as const)),
);

const NEGATIVE: InventoryReason[] = ["order_reserved", "mortality", "damage"];
const POSITIVE: InventoryReason[] = [
  "initial_stock",
  "restock",
  "order_released",
  "customer_return",
];

it("shows orders at every stage: weekday mornings have work in progress (DATABASE.md §5)", () => {
  // The second end time is a Sunday evening: nothing is prepared or delivered on Sundays.
  const weekday = histories[0]?.history.orders ?? [];
  const statuses = new Set(weekday.map((order) => order.status));
  for (const status of [
    "pending",
    "confirmed",
    "processing",
    "dispatched",
    "completed",
    "cancelled",
  ] as const) {
    expect(statuses, status).toContain(status);
  }
});

it("dispatches deliveries only on each zone's delivery days", () => {
  const allowed: Record<string, number[]> = {
    "Thika Road corridor": [1, 2, 3, 4, 5, 6],
    Nairobi: [2, 4, 6],
    "Machakos and Kajiado": [6],
  };
  for (const { history } of histories) {
    for (const order of history.orders) {
      const dispatched = order.events.find((event) => event.label === "Out for delivery");
      if (!dispatched || !order.delivery) continue;
      const weekday = new Date(Date.parse(dispatched.at) + 3 * 3_600_000).getUTCDay();
      expect(allowed[order.delivery.zoneName], order.orderNumber).toContain(weekday);
    }
  }
});

describe.each(histories)("history ending $end", ({ end, history }) => {
  const endMs = Date.parse(end);

  it("is deterministic", () => {
    const again = generateHistory(end);
    expect(again.orders.map((order) => order.orderNumber)).toEqual(
      history.orders.map((order) => order.orderNumber),
    );
    expect(again.movements).toEqual(history.movements);
  });

  it("has about six months of orders, numbered in time order from PH010001", () => {
    expect(history.orders.length).toBeGreaterThan(1_000);
    expect(history.orders.length).toBeLessThan(2_500);
    history.orders.forEach((order, index) => {
      expect(order.orderNumber).toBe(
        `PH${String(HISTORY_FIRST_ORDER_SEQ + index).padStart(6, "0")}`,
      );
    });
    const placed = history.orders.map((order) => Date.parse(order.placedAt));
    expect(placed).toEqual([...placed].sort((a, b) => a - b));
    expect(Math.max(...placed)).toBeLessThan(endMs);
    expect(endMs - Math.min(...placed)).toBeLessThanOrEqual((HISTORY_DAYS + 1) * 86_400_000);
    expect(endMs - Math.min(...placed)).toBeGreaterThan((HISTORY_DAYS - 2) * 86_400_000);
  });

  it("prices every order correctly and respects each variant's quantity rules (BR-06)", () => {
    for (const order of history.orders) {
      const subtotal = order.items.reduce((sum, item) => sum + item.lineTotalMinor, 0);
      expect(order.subtotalMinor).toBe(subtotal);
      expect(order.totalMinor).toBe(
        order.subtotalMinor - order.discountMinor + order.deliveryFeeMinor,
      );
      expect(order.discountMinor).toBeLessThanOrEqual(order.subtotalMinor);
      for (const item of order.items) {
        expect(item.lineTotalMinor).toBe(item.unitPriceMinor * item.quantity);
        const variant = variants.get(item.variantId);
        expect(variant, item.variantId).toBeDefined();
        if (!variant) continue;
        const rule = {
          min: variant.minOrderQty,
          step: variant.orderStep,
          max: variant.maxOrderQty,
        };
        expect(isValidQuantity(item.quantity, rule), `${order.orderNumber} ${item.variantId}`).toBe(
          true,
        );
      }
      expect(order.fulfilmentMethod === "delivery").toBe(order.delivery !== null);
      expect(order.fulfilmentMethod === "collection").toBe(order.pickupLocationId !== null);
    }
  });

  it("keeps statuses, payments and events consistent with what has happened by the end", () => {
    for (const order of history.orders) {
      for (const item of [...order.events, ...order.payments, ...(order.refunds ?? [])]) {
        expect(Date.parse(item.at)).toBeLessThanOrEqual(endMs);
      }
      const paid = order.payments
        .filter((payment) => payment.status === "succeeded")
        .reduce((sum, payment) => sum + payment.amountMinor, 0);
      if (order.paymentStatus === "unpaid") expect(paid).toBe(0);
      if (order.paymentStatus === "paid") expect(paid).toBeGreaterThanOrEqual(order.totalMinor);
      // A completed order has been paid, whatever the method.
      if (order.status === "completed") expect(paid).toBeGreaterThan(0);
      // Only orders still waiting for payment hold stock (BR-09).
      if (order.reservedUntil !== null) {
        expect(order).toMatchObject({ status: "pending", paymentMethod: "mpesa_stk" });
      }
    }
  });

  it("includes every channel and payment method, refunds and promo codes", () => {
    expect(new Set(history.orders.map((order) => order.channel))).toEqual(
      new Set(["web", "phone", "whatsapp", "walk_in"]),
    );
    expect(new Set(history.orders.map((order) => order.paymentMethod))).toEqual(
      new Set(["mpesa_stk", "mpesa_paybill", "pay_on_delivery", "pay_on_collection"]),
    );
    expect(history.orders.some((order) => (order.refunds ?? []).length > 0)).toBe(true);
    expect(history.orders.some((order) => order.promoCode !== null)).toBe(true);
  });

  it("has one late M-Pesa payment on a cancelled order waiting for review (BR-21)", () => {
    const flagged = history.orders.filter((order) => order.needsReview);
    expect(flagged).toHaveLength(1);
    expect(flagged[0]).toMatchObject({ status: "cancelled", paymentStatus: "paid" });
  });

  it("keeps a stock ledger where every balance is the running total and never negative", () => {
    const balances = new Map<string, number>();
    for (const movement of history.movements) {
      expect(movement.delta).not.toBe(0);
      if (NEGATIVE.includes(movement.reason)) expect(movement.delta).toBeLessThan(0);
      if (POSITIVE.includes(movement.reason)) expect(movement.delta).toBeGreaterThan(0);
      if (["mortality", "damage", "count_correction"].includes(movement.reason)) {
        expect(movement.note?.trim()).toBeTruthy();
      }
      const balance = (balances.get(movement.variantId) ?? 0) + movement.delta;
      expect(movement.balanceAfter, movement.id).toBe(balance);
      expect(balance).toBeGreaterThanOrEqual(0);
      balances.set(movement.variantId, balance);
      expect(Date.parse(movement.createdAt)).toBeLessThan(endMs);
    }
    const times = history.movements.map((movement) => Date.parse(movement.createdAt));
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it("ends each tracked variant at its catalogue stock (stock = Σ delta)", () => {
    const balances = new Map<string, number>();
    for (const movement of history.movements) {
      balances.set(movement.variantId, movement.balanceAfter);
    }
    for (const [variantId, balance] of balances) {
      expect(balance, variantId).toBe(variants.get(variantId)?.stockQuantity);
    }
  });

  it("reserves stock for every tracked line and releases it for cancelled orders", () => {
    const reserved = new Map<string, number>();
    const released = new Map<string, number>();
    for (const movement of history.movements) {
      const key = `${movement.orderNumber}|${movement.variantId}`;
      if (movement.reason === "order_reserved") reserved.set(key, -movement.delta);
      if (movement.reason === "order_released") released.set(key, movement.delta);
    }
    for (const order of history.orders) {
      for (const item of order.items) {
        if (!variants.get(item.variantId)?.trackInventory) continue;
        const key = `${order.orderNumber}|${item.variantId}`;
        expect(reserved.get(key), key).toBe(item.quantity);
        if (order.status === "cancelled") expect(released.get(key), key).toBe(item.quantity);
        else expect(released.has(key), key).toBe(false);
      }
    }
  });

  it("records a counts-only funnel that narrows at each step (ADR-018)", () => {
    const totals = new Map<string, number>();
    for (const count of history.funnel) {
      expect(count.count).toBeGreaterThan(0);
      totals.set(count.event, (totals.get(count.event) ?? 0) + count.count);
    }
    const views = totals.get("product_view") ?? 0;
    const carts = totals.get("add_to_cart") ?? 0;
    const checkouts = totals.get("checkout_start") ?? 0;
    const placed = totals.get("order_placed") ?? 0;
    expect(views).toBeGreaterThan(carts);
    expect(carts).toBeGreaterThan(checkouts);
    expect(checkouts).toBeGreaterThan(placed);
    expect(placed).toBe(history.orders.filter((order) => order.channel === "web").length);
  });

  it("uses sample contact details only", () => {
    for (const customer of history.customers) {
      expect(customer.phone).toMatch(/^\+2547000\d{5}$/);
      if (customer.email) expect(customer.email).toMatch(/@example\.com$/);
    }
  });
});
