import { expect, test } from "@playwright/test";

import { signInAsDemo, trackPageErrors, waitForHydration } from "./support";

// The admin role guard (P2C-04, ARCHITECTURE.md §6.2). UX only: from Phase 5 the database
// enforces the same rules, but the dashboard must already steer each role correctly.

test.describe("admin access", () => {
  test("a signed-out visitor signs in and comes back to the admin page they asked for", async ({
    page,
  }) => {
    await page.goto("/admin/orders");
    await expect(page).toHaveURL(/\/auth\/sign-in\?next=%2Fadmin%2Forders$/);
    await waitForHydration(page);

    await page.getByRole("button", { name: "Use the demo owner" }).click();
    await page.getByRole("button", { name: "Sign in", exact: true }).click();

    await expect(page).toHaveURL(/\/admin\/orders$/);
    await expect(page.getByRole("heading", { level: 1, name: "Orders" })).toBeVisible();
  });

  test("team members land on the dashboard; customers still go to their account", async ({
    page,
  }) => {
    await signInAsDemo(page, "staff");
    await expect(page).toHaveURL(/\/admin$/);

    await page.context().clearCookies();
    await page.evaluate(() => window.localStorage.clear());
    await signInAsDemo(page, "customer");
    await expect(page).toHaveURL(/\/account$/);
  });

  test("a customer is refused the admin", async ({ page }) => {
    await signInAsDemo(page, "customer");
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/access-denied$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "You don't have access to this page",
    );
  });

  test("staff see only their modules, and owner-only pages explain why", async ({
    page,
    isMobile,
  }) => {
    const errors = trackPageErrors(page);
    await signInAsDemo(page, "staff");
    if (isMobile) await page.getByRole("button", { name: "Open admin menu" }).click();
    const nav = page.getByRole("navigation", { name: "Admin" }).last();

    for (const allowed of [
      "Overview",
      "Orders",
      "Inventory",
      "Messages",
      "Products",
      "Documents",
    ]) {
      await expect(nav.getByRole("link", { name: allowed, exact: true })).toBeVisible();
    }
    for (const hidden of ["Customers", "Categories", "Promotions", "Reports", "Settings"]) {
      await expect(nav.getByRole("link", { name: hidden, exact: true })).toHaveCount(0);
    }

    await page.goto("/admin/settings");
    await expect(
      page.getByRole("heading", { name: "This page is for the business owner" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Go to the overview" }).click();
    await expect(page).toHaveURL(/\/admin$/);
    expect(errors).toEqual([]);
  });

  test("the owner sees every module", async ({ page, isMobile }) => {
    await signInAsDemo(page, "owner");
    if (isMobile) await page.getByRole("button", { name: "Open admin menu" }).click();
    const nav = page.getByRole("navigation", { name: "Admin" }).last();
    for (const name of ["Customers", "Reports", "Settings", "Audit log", "Analytics"]) {
      await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
    }
  });
});
