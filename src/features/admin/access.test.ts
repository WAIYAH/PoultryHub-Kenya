import { describe, expect, it } from "vitest";

import { accessFor, adminRoleOf, canSeeRevenue } from "./access";

// The staff column of ARCHITECTURE.md §6.2, row by row.
describe("accessFor", () => {
  it.each([
    ["/admin", "full"],
    ["/admin/orders", "full"],
    ["/admin/orders/PH001001", "full"],
    ["/admin/orders/new", "full"],
    ["/admin/products", "view"],
    ["/admin/products/prd-eggs", "view"],
    ["/admin/products/new", "none"],
    ["/admin/categories", "none"],
    ["/admin/inventory/movements", "full"],
    ["/admin/customers/usr-1", "none"],
    ["/admin/payments/pay-1", "view"],
    ["/admin/promotions", "none"],
    ["/admin/delivery", "view"],
    ["/admin/content/faqs", "none"],
    ["/admin/blog/new", "none"],
    ["/admin/messages", "full"],
    ["/admin/analytics", "view"],
    ["/admin/reports/sales", "none"],
    ["/admin/documents/doc-1", "view"],
    ["/admin/quotes/new", "full"],
    ["/admin/settings/team", "none"],
    ["/admin/audit-log", "none"],
  ] as const)("staff on %s: %s", (path, expected) => {
    expect(accessFor("staff", path)).toBe(expected);
  });

  it("ignores a trailing slash and doesn't match partial segments", () => {
    expect(accessFor("staff", "/admin/")).toBe("full");
    expect(accessFor("staff", "/admin/orders/")).toBe("full");
    expect(accessFor("staff", "/admin/ordersx")).toBe("none");
  });

  it("keeps unknown admin pages admin-only (fails closed)", () => {
    expect(accessFor("staff", "/admin/new-module")).toBe("none");
  });

  it("gives admins everything and customers nothing", () => {
    expect(accessFor("admin", "/admin/settings/team")).toBe("full");
    expect(accessFor("admin", "/admin/unknown-page")).toBe("full");
    expect(accessFor(null, "/admin")).toBe("none");
  });
});

describe("adminRoleOf", () => {
  it("picks the highest role", () => {
    expect(adminRoleOf(["staff", "admin"])).toBe("admin");
    expect(adminRoleOf(["staff"])).toBe("staff");
    expect(adminRoleOf([])).toBeNull();
  });
});

describe("canSeeRevenue", () => {
  it("is admin-only", () => {
    expect(canSeeRevenue("admin")).toBe(true);
    expect(canSeeRevenue("staff")).toBe(false);
    expect(canSeeRevenue(null)).toBe(false);
  });
});
