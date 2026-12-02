import { expect, test } from "@playwright/test";

import { waitForHydration } from "./support";

// Host rules (P2B-04 to P2B-06, SEO-01, SEO-05): the preview server applies the generated
// _headers and _redirects the way Cloudflare does, so these checks cover what visitors get.

const TEMPLATES = [
  "/",
  "/shop",
  "/shop/eggs",
  "/products/farm-fresh-eggs",
  "/products/layers-mash", // published after the build: rendered in the browser
  "/blog",
  "/blog/feeding-layers",
  "/about",
  "/contact",
  "/faq",
  "/policies/privacy",
  "/track-order",
  "/search?q=mayai",
  "/cart",
  "/checkout",
  "/auth/sign-in",
  "/account",
  "/admin",
  "/no-such-page",
];

const PRIVATE = [
  "/cart",
  "/checkout",
  "/search",
  "/auth/sign-in",
  "/account",
  "/account/orders",
  "/orders/PH001000",
  "/admin",
  "/admin/orders",
  "/__spa-fallback.html",
  "/about.data",
];

const PUBLIC = ["/", "/shop", "/products/farm-fresh-eggs", "/blog", "/about"];

test.describe("host rules", () => {
  test("every response carries the security headers", async ({ request }) => {
    for (const path of ["/", "/products/farm-fresh-eggs", "/admin", "/no-such-page"]) {
      const headers = (await request.get(path)).headers();
      expect(headers["strict-transport-security"], path).toContain("max-age=63072000");
      expect(headers["x-content-type-options"], path).toBe("nosniff");
      expect(headers["x-frame-options"], path).toBe("DENY");
      expect(headers["referrer-policy"], path).toBe("strict-origin-when-cross-origin");
      expect(headers["permissions-policy"], path).toContain("camera=()");
      expect(headers["cross-origin-opener-policy"], path).toBe("same-origin");
      const csp = headers["content-security-policy"] ?? "";
      for (const directive of [
        "default-src 'self'",
        "frame-ancestors 'none'",
        "object-src 'none'",
      ]) {
        expect(csp, path).toContain(directive);
      }
    }
  });

  test("private paths are noindex by header; public pages are not", async ({ request }) => {
    for (const path of PRIVATE) {
      expect((await request.get(path)).headers()["x-robots-tag"], path).toBe("noindex");
    }
    for (const path of PUBLIC) {
      expect((await request.get(path)).headers()["x-robots-tag"], path).toBeUndefined();
    }
  });

  test("hashed assets are cached for a year and pages revalidate", async ({ request }) => {
    const html = await (await request.get("/")).text();
    const asset = /\/assets\/[^"]+\.js/.exec(html)?.[0];
    expect(asset).toBeDefined();
    expect((await request.get(asset!)).headers()["cache-control"]).toBe(
      "public, max-age=31536000, immutable",
    );
    expect((await request.get("/")).headers()["cache-control"]).toBe(
      "public, max-age=0, must-revalidate",
    );
  });

  test("unknown URLs get a real 404 with the pre-rendered not-found page", async ({ request }) => {
    for (const path of ["/no-such-page", "/deep/no/such/page", "/assets/missing.js"]) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(404);
      // Readable without JavaScript (NFR-COMP-3): the page is pre-rendered.
      expect(await response.text(), path).toContain("couldn&#x27;t find that page");
    }
  });

  test("pre-rendered pages and client-rendered routes are served with 200", async ({ request }) => {
    for (const path of ["/", "/shop/eggs", "/products/farm-fresh-eggs", "/blog/feeding-layers"]) {
      expect((await request.get(path)).status(), path).toBe(200);
    }
    for (const path of ["/cart", "/checkout", "/account/orders", "/admin/orders", "/search"]) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(200);
      expect(await response.text(), path).toContain('"isSpaMode":true'); // the SPA shell
    }
  });

  test("the content security policy blocks nothing the site uses", async ({ page }) => {
    await page.addInitScript(() => {
      const store = window as unknown as { cspViolations: string[] };
      store.cspViolations = [];
      document.addEventListener("securitypolicyviolation", (event) => {
        store.cspViolations.push(`${event.violatedDirective} ${event.blockedURI}`);
      });
    });
    const consoleViolations: string[] = [];
    page.on("console", (message) => {
      if (/Content Security Policy/i.test(message.text())) consoleViolations.push(message.text());
    });

    for (const path of TEMPLATES) {
      await page.goto(path);
      await waitForHydration(page);
      await page.waitForLoadState("networkidle");
      const violations = await page.evaluate(
        () => (window as unknown as { cspViolations: string[] }).cspViolations,
      );
      expect(violations, path).toEqual([]);
    }
    expect(consoleViolations).toEqual([]);
  });
});
