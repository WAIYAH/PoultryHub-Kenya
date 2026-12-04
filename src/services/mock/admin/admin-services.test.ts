import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppError } from "@/lib/errors";

import { mutateState, resetDemoState } from "../state";

import { historyFor, currentState } from "./data";
import { createMockNotificationService } from "./notifications";
import { createMockAdminSearchService } from "./search";

// The admin mock services stand in for the database and its RLS in Phase 2C (ADR-016): they
// must refuse customers, hide owner-only data from staff, and behave the same way every run.
const HISTORY_ENDS = "2026-12-01T07:15:00.000Z";

async function rejection(promise: Promise<unknown>): Promise<AppError> {
  const error: unknown = await promise.then(
    () => null,
    (reason: unknown) => reason,
  );
  if (!(error instanceof AppError)) throw new Error(`Expected an AppError, got ${String(error)}`);
  return error;
}

function signInAs(userId: string | null) {
  mutateState((state) => {
    state.sessionUserId = userId;
  });
}

beforeEach(() => {
  resetDemoState();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(Date.parse(HISTORY_ENDS) + 5 * 60_000));
  mutateState((state) => {
    state.historyEndsAt = HISTORY_ENDS;
  });
  signInAs("usr-demo-admin");
});

afterEach(() => {
  vi.useRealTimers();
});

describe("admin services: access", () => {
  it.each([
    [null, "UNAUTHENTICATED"],
    ["usr-demo", "FORBIDDEN"],
  ] as const)("refuse %s with %s", async (userId, code) => {
    signInAs(userId);
    expect((await rejection(createMockNotificationService().list())).code).toBe(code);
    expect((await rejection(createMockAdminSearchService().search("PH01"))).code).toBe(code);
  });
});

describe("notifications (ADM-17)", () => {
  it("lists the last day's orders, low stock and the payment waiting for review", async () => {
    const feed = await createMockNotificationService().list();

    const types = new Set(feed.items.map((item) => item.type));
    expect(types).toEqual(new Set(["new_order", "low_stock", "payment_review"]));
    const dayAgo = Date.now() - 24 * 60 * 60_000;
    for (const item of feed.items.filter((i) => i.type === "new_order")) {
      expect(Date.parse(item.at)).toBeGreaterThan(dayAgo);
    }
    expect(feed.items.map((item) => item.title)).toContain("Out of stock: Spent layer hens");
    const times = feed.items.map((item) => Date.parse(item.at));
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });

  it("doesn't show payment reviews to staff, which are the owner's decision (BR-21)", async () => {
    signInAs("usr-demo-staff");

    const feed = await createMockNotificationService().list();

    expect(feed.items.some((item) => item.type === "payment_review")).toBe(false);
    expect(feed.items.some((item) => item.type === "new_order")).toBe(true);
  });

  it("counts items as unread until each team member opens the list", async () => {
    const service = createMockNotificationService();
    const before = await service.list();
    expect(before.unreadCount).toBe(before.items.length);

    await service.markAllSeen();
    expect((await service.list()).unreadCount).toBe(0);

    vi.setSystemTime(Date.now() + 60_000);
    mutateState((state) => {
      state.contactMessages.push({
        id: "msg-new",
        name: "Sample Visitor",
        subject: "wholesale_quote",
        message: "Do you supply hotels?",
        createdAt: new Date().toISOString(),
        status: "new",
      });
    });
    const after = await service.list();
    expect(after.unreadCount).toBe(1);
    expect(after.items[0]).toMatchObject({ type: "new_message", unread: true });

    signInAs("usr-demo-staff"); // staff haven't opened theirs yet
    const staff = await service.list();
    expect(staff.unreadCount).toBe(staff.items.length);
  });
});

describe("command palette search (ADM-29)", () => {
  it("needs at least two characters", async () => {
    const results = await createMockAdminSearchService().search(" p ");
    expect(results).toMatchObject({ orders: [], customers: [], products: [] });
  });

  it("finds orders by number, best matches first", async () => {
    const results = await createMockAdminSearchService().search("ph01000");

    expect(results.orders.length).toBeGreaterThan(0);
    for (const order of results.orders) expect(order.orderNumber).toMatch(/^PH01000/);
  });

  it("finds a customer and their orders however the phone number is typed", async () => {
    const customer = historyFor(currentState()).customers.find((c) => !c.isBusiness);
    if (!customer) throw new Error("no history customer");
    const local = `0${customer.phone.slice(4)}`; // +254700010000 → 0700010000

    for (const typed of [customer.phone, local, `${local.slice(0, 4)} ${local.slice(4)}`]) {
      const results = await createMockAdminSearchService().search(typed);
      expect(
        results.customers.map((c) => c.id),
        typed,
      ).toContain(customer.id);
    }
    const byName = await createMockAdminSearchService().search(customer.name, 50);
    const found = byName.customers.find((c) => c.id === customer.id);
    expect(found?.orderCount).toBeGreaterThan(0);
  });

  it("finds products by name or SKU", async () => {
    const service = createMockAdminSearchService();
    expect((await service.search("layers")).products.map((p) => p.name)).toContain("Layers mash");
    expect((await service.search("SAMPLE-EGG-M")).products[0]).toMatchObject({
      name: "Farm fresh eggs",
      categoryName: "Eggs",
    });
  });

  it("never returns customer records to staff", async () => {
    signInAs("usr-demo-staff");
    const customer = historyFor(currentState()).customers[0];

    const results = await createMockAdminSearchService().search(customer?.name ?? "Kamau");

    expect(results.customers).toEqual([]);
    expect(results.orders.length).toBeGreaterThan(0);
  });
});
