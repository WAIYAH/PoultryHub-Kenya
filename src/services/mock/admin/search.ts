import { categories, products } from "@/mocks/fixtures/catalog";
import type { AdminSearchResults } from "@/types/admin";

import type { AdminSearchService } from "../../admin-contracts";
import { mockRequest } from "../latency";

import { allOrders, currentState, historyFor, requireTeamMember } from "./data";

// Command palette search (ADM-29): orders by number, customer name or phone; customers; products
// by name or SKU. Phone numbers match however they're typed (0712…, 712…, +254712…).

const MIN_QUERY = 2;
const MIN_PHONE_DIGITS = 4;

/** Digits of a Kenyan number without the country code or trunk 0: "0712 345" → "712345". */
function phoneDigits(value: string): string {
  return value.replace(/\D/g, "").replace(/^254/, "").replace(/^0/, "");
}

/** 0 = starts with the query, 1 = contains it, null = no match. */
function rank(text: string, query: string): 0 | 1 | null {
  const index = text.toLowerCase().indexOf(query);
  if (index === -1) return null;
  return index === 0 ? 0 : 1;
}

function best<T>(items: T[], score: (item: T) => 0 | 1 | null, limit: number): T[] {
  return items
    .map((item) => ({ item, score: score(item) }))
    .filter((entry): entry is { item: T; score: 0 | 1 } => entry.score !== null)
    .sort((a, b) => a.score - b.score) // stable: ties keep their order (newest orders first)
    .slice(0, limit)
    .map((entry) => entry.item);
}

export function createMockAdminSearchService(): AdminSearchService {
  return {
    async search(rawQuery, limit = 5) {
      await mockRequest();
      const state = currentState();
      const member = requireTeamMember(state);
      const query = rawQuery.trim().toLowerCase();
      const empty: AdminSearchResults = {
        query: rawQuery,
        orders: [],
        customers: [],
        products: [],
      };
      if (query.length < MIN_QUERY) return empty;

      const digits = phoneDigits(query);
      const byPhone = (phone: string | null) =>
        digits.length >= MIN_PHONE_DIGITS && phone !== null && phoneDigits(phone).includes(digits)
          ? 1
          : null;
      const orders = allOrders(state);

      const orderMatches = best(
        orders,
        (order) =>
          rank(order.orderNumber, query) ??
          rank(order.customer.name, query) ??
          byPhone(order.customer.phone),
        limit,
      );

      // Staff can't open customer records (ARCHITECTURE.md §6.2), so they don't find them either.
      let customerMatches: AdminSearchResults["customers"] = [];
      if (member.role === "admin") {
        const orderCounts = new Map<string, number>();
        for (const order of orders) {
          const key = phoneDigits(order.customer.phone);
          orderCounts.set(key, (orderCounts.get(key) ?? 0) + 1);
        }
        const people = [
          ...state.users
            .filter((user) => user.roles.length === 0)
            .map((user) => ({
              id: user.id,
              name: user.fullName,
              phone: user.phone,
              email: user.email,
            })),
          ...historyFor(state).customers.map(({ id, name, phone, email }) => ({
            id,
            name,
            phone,
            email,
          })),
        ];
        customerMatches = best(
          people,
          (person) =>
            rank(person.name, query) ??
            (person.email ? rank(person.email, query) : null) ??
            byPhone(person.phone),
          limit,
        ).map(({ id, name, phone }) => ({
          id,
          name,
          phone,
          orderCount: phone ? (orderCounts.get(phoneDigits(phone)) ?? 0) : 0,
        }));
      }

      const productMatches = best(
        products,
        (product) =>
          rank(product.name, query) ??
          (product.variants.some((variant) => variant.sku.toLowerCase().includes(query))
            ? 1
            : null),
        limit,
      ).map((product) => ({
        id: product.id,
        name: product.name,
        categoryName: categories.find((c) => c.slug === product.categorySlug)?.name ?? "",
        variantCount: product.variants.length,
      }));

      return {
        query: rawQuery,
        orders: orderMatches.map(toOrderResult),
        customers: customerMatches,
        products: productMatches,
      };
    },
  };
}

function toOrderResult(
  order: ReturnType<typeof allOrders>[number],
): AdminSearchResults["orders"][number] {
  return {
    orderNumber: order.orderNumber,
    customerName: order.customer.name,
    status: order.status,
    totalMinor: order.totalMinor,
    placedAt: order.placedAt,
  };
}
