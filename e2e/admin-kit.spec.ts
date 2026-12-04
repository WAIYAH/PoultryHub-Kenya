import { expect, test, type Page } from "@playwright/test";

import {
  expectNoHorizontalScroll,
  expectNoSeriousA11yViolations,
  signInAsDemo,
  trackPageErrors,
} from "./support";

// The admin UI kit (P2C-07, DESIGN_SYSTEM.md §9.6) on its development-only review page. The
// modules built on it in C2–C5 get their own journeys (J8–J12, J15–J19).

const KIT = "/admin/ui-kit";

async function openKit(page: Page, query: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signInAsDemo(page, "owner", `${KIT}?${query}`);
  await expect(page).toHaveURL(new RegExp(`${KIT}\\?`));
}

/** "View the shop" in the profile menu: a link to another page, on phones and desktops alike. */
async function leaveForTheShop(page: Page) {
  await page.getByRole("button", { name: /^Account: / }).click();
  await page.getByRole("menuitem", { name: "View the shop" }).click();
}

test.describe("admin UI kit", () => {
  for (const [template, heading] of [
    ["dashboard", "Overview"],
    ["list", "Orders"],
    ["detail", /^PH\d+$/],
    ["form", "Edit product"],
  ] as const) {
    test(`the ${template} template renders cleanly`, async ({ page }) => {
      const errors = trackPageErrors(page);
      await openKit(page, `template=${template}&compare=1`);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await expectNoHorizontalScroll(page);
      await expectNoSeriousA11yViolations(page);
      expect(errors).toEqual([]);
    });
  }

  test("list filters, saved views and selection follow the URL", async ({ page, isMobile }) => {
    await openKit(page, "template=list");
    const views = page.getByRole("navigation", { name: "Saved views" });
    await expect(views.getByRole("link", { name: "All orders" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    if (isMobile) await page.getByRole("button", { name: /^Filters/ }).click();
    await page.getByLabel("Status").selectOption("confirmed");
    if (isMobile) await page.getByRole("button", { name: "Done" }).click();

    await expect(page).toHaveURL(/[?&]status=confirmed/);
    await expect(views.getByRole("link", { name: "To process" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    const chip = page.getByRole("button", { name: "Remove filter Status: Confirmed" });
    await expect(chip).toBeVisible();

    const boxes = page.getByRole("checkbox", { name: /^Select order PH/ });
    await boxes.nth(0).click();
    await boxes.nth(1).click();
    const bulk = page.getByRole("region", { name: "Bulk actions" });
    await expect(bulk).toContainText("2 selected");
    await expect(
      page.getByRole("checkbox", { name: /Select all (rows )?on this page/ }),
    ).toHaveAttribute("data-state", "indeterminate");
    await bulk.getByRole("button", { name: "Clear" }).click();
    await expect(bulk).toBeHidden();

    await chip.click();
    await expect(page).not.toHaveURL(/status=/);
  });

  test("the date range and comparison change the figures", async ({ page }) => {
    await openKit(page, "template=dashboard");
    await page.getByRole("button", { name: /^Last 30 days/ }).click();
    // Choosing a preset applies it and closes the popover, so the radio is gone afterwards.
    await page.getByRole("radio", { name: "Last 7 days" }).click();
    await expect(page).toHaveURL(/range=7d/);

    await page.getByRole("button", { name: /^Last 7 days/ }).click();
    await page.getByRole("switch", { name: "Compare with previous period" }).click();
    await expect(page).toHaveURL(/compare=1/);
    await page.keyboard.press("Escape");
    await expect(page.getByText(/^Compared with /)).toBeVisible();
    await expect(page.getByText("vs previous 7 days").first()).toBeVisible();

    const trend = page.getByRole("region", { name: "Sales trend" });
    await trend.getByRole("button", { name: "Table" }).click();
    await expect(trend.getByRole("columnheader", { name: "Comparison" })).toBeVisible();
    await expect(trend.getByRole("row")).toHaveCount(8); // header + 7 days
  });

  test("cancelling an order needs a reason", async ({ page }) => {
    await openKit(page, "template=detail");
    await page.getByRole("button", { name: "Cancel order" }).click();
    const dialog = page.getByRole("alertdialog");
    await dialog.getByRole("button", { name: "Cancel order" }).click();
    await expect(dialog.getByText("Give a reason of at least 5 characters.")).toBeVisible();

    await dialog.getByLabel("Reason").fill("Customer asked to cancel by phone");
    await dialog.getByRole("button", { name: "Cancel order" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText("Order cancelled (demo)")).toBeVisible();
  });

  test("a form with unsaved changes asks before leaving", async ({ page }) => {
    await openKit(page, "template=form");
    await expect(page.getByText("All changes saved")).toBeVisible();
    await page.getByLabel("Product name").fill("Kienyeji layers, 20 weeks");
    await expect(page.getByText("Unsaved changes")).toBeVisible();

    await leaveForTheShop(page);
    const dialog = page.getByRole("alertdialog", { name: "Leave without saving?" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Stay on this page" }).click();
    await expect(page).toHaveURL(new RegExp(KIT));
    await expect(page.getByLabel("Product name")).toHaveValue("Kienyeji layers, 20 weeks");

    await page.getByRole("button", { name: "Discard" }).click();
    await expect(page.getByText("All changes saved")).toBeVisible();
    await leaveForTheShop(page);
    await expect(page).toHaveURL(/\/$/);
  });
});
