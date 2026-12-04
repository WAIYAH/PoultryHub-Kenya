// What the admin mock services read: the generated SAMPLE history merged with everything the demo
// wrote (DemoState). Plays the part of the database and its RLS for Phase 2C (ADR-016).
import { highestRole } from "@/domain/roles";
import { AppError } from "@/lib/errors";
import type { FixtureOrder } from "@/mocks/fixtures/accounts";
import { products } from "@/mocks/fixtures/catalog";
import { generateHistory, type GeneratedHistory } from "@/mocks/fixtures/history";
import type { AppRole, ProductVariant } from "@/types/domain";

import { settleOrders } from "../orders";
import { mutateState, type DemoState } from "../state";

let cache: { endsAt: string; history: GeneratedHistory } | null = null;

/** The generated history for this demo state (~40 ms the first time, then cached). */
export function historyFor(state: DemoState): GeneratedHistory {
  if (cache?.endsAt !== state.historyEndsAt) {
    cache = { endsAt: state.historyEndsAt, history: generateHistory(state.historyEndsAt) };
  }
  return cache.history;
}

/**
 * The demo state after the scheduled jobs have run (expired holds cancelled, BR-09), as the
 * database would be when an admin page loads.
 */
export function currentState(): DemoState {
  return mutateState((state) => {
    settleOrders(state);
    return state;
  });
}

export interface TeamMember {
  id: string;
  name: string;
  role: AppRole;
}

/** The signed-in team member. Like RLS: no session is UNAUTHENTICATED, a customer FORBIDDEN. */
export function requireTeamMember(state: DemoState): TeamMember {
  const user = state.users.find((u) => u.id === state.sessionUserId);
  if (!user) throw new AppError("UNAUTHENTICATED");
  const role = highestRole(user.roles);
  if (role === null) throw new AppError("FORBIDDEN");
  return { id: user.id, name: user.fullName, role };
}

/**
 * Every order, newest first. A history order an admin has changed is copied into the demo state,
 * so the stored copy wins over the generated one.
 */
export function allOrders(state: DemoState): FixtureOrder[] {
  const stored = new Set(state.orders.map((order) => order.orderNumber));
  const merged = [
    ...historyFor(state).orders.filter((order) => !stored.has(order.orderNumber)),
    ...state.orders,
  ];
  return merged.sort((a, b) => Date.parse(b.placedAt) - Date.parse(a.placedAt));
}

export interface VariantStock {
  productId: string;
  productName: string;
  variant: ProductVariant;
  /** Units on hand now, after demo orders and adjustments. */
  stock: number;
}

/**
 * Stock of every tracked variant: the catalogue figure (where the generated ledger ends), plus
 * stock movements recorded in the demo, minus what demo orders hold (BR-08), as in the shop.
 */
export function currentStock(state: DemoState): VariantStock[] {
  const change = new Map<string, number>();
  for (const movement of state.movements) {
    change.set(movement.variantId, (change.get(movement.variantId) ?? 0) + movement.delta);
  }
  for (const order of state.orders) {
    if (!order.reservesStock || order.status === "cancelled") continue;
    for (const item of order.items) {
      change.set(item.variantId, (change.get(item.variantId) ?? 0) - item.quantity);
    }
  }
  return products.flatMap((product) =>
    product.variants
      .filter((variant) => variant.trackInventory)
      .map((variant) => ({
        productId: product.id,
        productName: product.name,
        variant,
        stock: Math.max(0, variant.stockQuantity + (change.get(variant.id) ?? 0)),
      })),
  );
}
