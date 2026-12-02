import { devices, expect, test, type Browser, type Page } from "@playwright/test";

import { waitForHydration } from "./support";

// Responsive layout (NFR-COMP-2, P2B-13): every sitemap page plus the cart, checkout, auth, account
// and 404 pages at 320, 360, 768 and 1280 px. Phones are emulated as phones (touch, mobile
// viewport). Checks: no sideways scroll, nothing cut off at the screen edge, and every control at
// least 24 px (WCAG 2.5.8).

const WIDTHS = [
  { width: 320, phone: true },
  { width: 360, phone: true },
  { width: 768, phone: false },
  { width: 1280, phone: false },
];

const EXTRA_PAGES = [
  "/search?q=mayai",
  "/cart",
  "/checkout",
  "/auth/sign-in",
  "/auth/sign-up",
  "/account",
  "/no-such-page",
];

/** Visible elements whose box leaves the screen, other than inside a deliberate scroll area. */
function clippedElements(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const scrollsSideways = (element: Element) =>
      ["auto", "scroll", "hidden", "clip"].includes(getComputedStyle(element).overflowX);
    const clipped: string[] = [];
    for (const element of document.querySelectorAll("body *")) {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      if (rect.width === 0 || style.visibility === "hidden" || style.position === "fixed") continue;
      if (rect.right <= width + 1 && rect.left >= -1) continue;
      let parent = element.parentElement;
      let contained = false;
      while (parent && parent !== document.body) {
        if (scrollsSideways(parent)) {
          contained = true;
          break;
        }
        parent = parent.parentElement;
      }
      if (!contained && !element.closest(".sr-only, [aria-hidden='true']")) {
        clipped.push(`${element.tagName.toLowerCase()}.${String(element.className).slice(0, 60)}`);
      }
      if (clipped.length >= 5) break;
    }
    return clipped;
  });
}

/** Controls smaller than 24 × 24 px. Radios and checkboxes count by their label. */
function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const small: string[] = [];
    const controls = document.querySelectorAll<HTMLElement>(
      "button, select, textarea, input:not([type='hidden']), [role='button']",
    );
    for (const control of controls) {
      const style = getComputedStyle(control);
      if (style.visibility === "hidden" || control.closest(".sr-only, [hidden]")) continue;
      const isToggle =
        control instanceof HTMLInputElement && ["radio", "checkbox"].includes(control.type);
      const target = isToggle ? (control.closest("label") ?? control) : control;
      const rect = target.getBoundingClientRect();
      if (rect.width <= 2 || rect.height <= 2) continue; // visually hidden (sr-only)
      if (rect.width < 24 || rect.height < 24) {
        const name = control.getAttribute("aria-label") ?? control.textContent?.trim() ?? "";
        small.push(
          `${control.tagName.toLowerCase()} "${name.slice(0, 30)}" ${Math.round(rect.width)}×${Math.round(rect.height)}`,
        );
      }
    }
    return small;
  });
}

async function newPage(browser: Browser, width: number, phone: boolean): Promise<Page> {
  const context = await browser.newContext(
    phone
      ? { ...devices["Pixel 5"], viewport: { width, height: 780 } }
      : { viewport: { width, height: 900 } },
  );
  return context.newPage();
}

for (const { width, phone } of WIDTHS) {
  test(`layout holds at ${width} px`, async ({ browser, request, isMobile }) => {
    test.skip(isMobile, "Each width sets up its own device; one project runs them.");
    test.setTimeout(240_000);
    const sitemap = await (await request.get("/sitemap.xml")).text();
    const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
      (match) => new URL(match[1] ?? "").pathname,
    );

    const page = await newPage(browser, width, phone);
    // Fill the cart first, so the cart and checkout pages show their full layout.
    await page.goto("/products/farm-fresh-eggs");
    await waitForHydration(page);
    await page
      .getByRole("button", { name: /add to cart/i })
      .first()
      .click();
    await page.keyboard.press("Escape");

    for (const path of [...paths, ...EXTRA_PAGES]) {
      await page.goto(path);
      await page.locator("h1").first().waitFor();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect.soft(overflow, `${path} at ${width} px: sideways scroll`).toBeLessThanOrEqual(0);
      expect.soft(await clippedElements(page), `${path} at ${width} px: cut off`).toEqual([]);
      expect.soft(await smallTargets(page), `${path} at ${width} px: small targets`).toEqual([]);
    }
    await page.context().close();
  });
}
