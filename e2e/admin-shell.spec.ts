import { expect, test, type Page } from "@playwright/test";

import {
  expectNoHorizontalScroll,
  expectNoSeriousA11yViolations,
  signInAsDemo,
  trackPageErrors,
} from "./support";

// The admin shell (P2C-08, ADM-01, ADM-17, ADM-29): breadcrumbs, the command palette and
// shortcuts, the notification bell, the demo role switch and the collapsible sidebar.

/**
 * Signs in and waits until the page has settled: the shell (whose keyboard listener must exist
 * before keys are pressed) and the route announcer moving focus to the heading, which would
 * otherwise close a menu opened in the same instant.
 */
async function openAdmin(page: Page, path = "/admin") {
  await signInAsDemo(page, "owner", path);
  await expect(page.getByRole("button", { name: /^Notifications/ })).toBeVisible();
  await expect(page.locator("main h1")).toBeFocused();
}

test.describe("admin shell", () => {
  test("breadcrumbs show where you are", async ({ page, isMobile }) => {
    await signInAsDemo(page, "owner", "/admin/settings/team");
    const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
    await expect(crumbs.getByText("Team")).toHaveAttribute("aria-current", "page");
    if (isMobile) {
      await expect(crumbs.getByRole("link", { name: "Settings" })).toBeHidden();
    } else {
      await crumbs.getByRole("link", { name: "Settings" }).click();
      await expect(page).toHaveURL(/\/admin\/settings$/);
    }
    await expectNoHorizontalScroll(page);
  });

  test("the command palette finds orders and pages from the keyboard", async ({ page }) => {
    const errors = trackPageErrors(page);
    await openAdmin(page);

    await page.keyboard.press("Control+k");
    const palette = page.getByRole("dialog", { name: "Search and commands" });
    // Type once the dialog has moved focus into its search box, as a person would.
    const input = palette.getByRole("combobox");
    await expect(input).toBeFocused();
    await page.keyboard.type("PH0100");
    const order = palette.getByRole("option", { name: /^PH0100\d+/ }).first();
    await expect(order).toBeVisible();
    await expectNoSeriousA11yViolations(page);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/admin\/orders\/PH0100\d+$/);
    await expect(palette).toBeHidden();
    // The route announcer moves focus to the new page's heading 60 ms after navigating.
    await expect(page.locator("main h1")).toBeFocused();

    await page.keyboard.press("/");
    await expect(input).toBeFocused();
    await page.keyboard.type("invent");
    await expect(input).toHaveValue("invent");
    await expect(palette.getByRole("option", { name: "Inventory" })).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/admin\/inventory$/);
    expect(errors).toEqual([]);
  });

  test("shortcuts go to modules and list themselves", async ({ page }) => {
    await openAdmin(page);
    await page.keyboard.press("g");
    await page.keyboard.press("o");
    await expect(page).toHaveURL(/\/admin\/orders$/);

    await page.keyboard.press("Shift+?");
    const help = page.getByRole("dialog", { name: "Keyboard shortcuts" });
    await expect(help).toBeVisible();
    await expect(help.getByText("Go to customers")).toBeVisible();
  });

  test("the bell lists news and can mark it seen", async ({ page }) => {
    await signInAsDemo(page, "owner", "/admin");
    const bell = page.getByRole("button", { name: /^Notifications/ });
    await bell.click();
    const panel = page.getByRole("dialog").filter({ hasText: "Notifications" });
    await expect(panel.getByRole("heading", { name: "Notifications" })).toBeVisible();
    const markSeen = panel.getByRole("button", { name: "Mark all as seen" });
    if (await markSeen.isVisible()) {
      await markSeen.click();
      await expect(bell).toHaveAccessibleName("Notifications");
    }
  });

  test("the demo role switch shows what staff can open", async ({ page, isMobile }) => {
    await openAdmin(page, "/admin/customers");
    await page.getByRole("button", { name: /^Account: .*, Owner$/ }).click();
    await page.getByRole("menuitem", { name: "Switch to the demo staff" }).click();

    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("button", { name: /^Account: .*, Staff$/ })).toBeVisible();
    if (isMobile) await page.getByRole("button", { name: "Open admin menu" }).click();
    const nav = page.getByRole("navigation", { name: "Admin" });
    await expect(nav.getByRole("link", { name: "Orders" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Customers" })).toHaveCount(0);
  });

  test("the sidebar folds into an icon rail and remembers it", async ({ page, isMobile }) => {
    test.skip(isMobile, "Phones and tablets use the menu sheet instead.");
    await signInAsDemo(page, "owner", "/admin");
    await page.getByRole("button", { name: "Collapse the sidebar" }).click();
    const nav = page.getByRole("navigation", { name: "Admin" });
    const orders = nav.getByRole("link", { name: "Orders" });
    await expect(orders).toBeVisible();
    expect((await orders.boundingBox())?.width).toBeLessThan(72);

    await page.reload();
    await expect(page.getByRole("button", { name: "Expand the sidebar" })).toBeVisible();
    await page.getByRole("button", { name: "Expand the sidebar" }).click();
    expect((await nav.getByRole("link", { name: "Orders" }).boundingBox())?.width).toBeGreaterThan(
      150,
    );
  });
});
