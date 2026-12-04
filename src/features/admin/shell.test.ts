import { describe, expect, it } from "vitest";

import { adminCrumbs, goToFor, shortcutFor, type ShortcutKey } from "./shell";

const labels = (path: string) => adminCrumbs(path).map((crumb) => crumb.label);

describe("adminCrumbs", () => {
  it("is just the overview on the overview", () => {
    expect(adminCrumbs("/admin")).toEqual([{ label: "Overview", href: "/admin" }]);
    expect(adminCrumbs("/admin/")).toEqual([{ label: "Overview", href: "/admin" }]);
  });

  it("names the module, then each deeper page", () => {
    expect(adminCrumbs("/admin/orders/PH010245")).toEqual([
      { label: "Overview", href: "/admin" },
      { label: "Orders", href: "/admin/orders" },
      { label: "PH010245", href: "/admin/orders/PH010245" },
    ]);
    expect(labels("/admin/orders/new")).toEqual(["Overview", "Orders", "New"]);
    expect(labels("/admin/settings/team")).toEqual(["Overview", "Settings", "Team"]);
    expect(labels("/admin/inventory/movements")).toEqual([
      "Overview",
      "Inventory",
      "Stock movements",
    ]);
  });

  it("prefers the most specific module", () => {
    expect(labels("/admin/content/pages")).toEqual(["Overview", "Policy pages"]);
    expect(labels("/admin/content/faqs")).toEqual(["Overview", "Content", "FAQs"]);
  });

  it("copes with pages outside the menu and with odd URLs", () => {
    expect(labels("/admin/ui-kit")).toEqual(["Overview", "UI kit"]);
    expect(labels("/admin/customers/a%20b")).toEqual(["Overview", "Customers", "a b"]);
    expect(labels("/admin/customers/%E0%A4%A")).toEqual(["Overview", "Customers", "%E0%A4%A"]);
  });
});

const press = (key: string, extra: Partial<ShortcutKey> = {}): ShortcutKey => ({
  key,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  inField: false,
  ...extra,
});

describe("shortcutFor", () => {
  it("opens the palette with Ctrl+K or ⌘K, even while typing", () => {
    expect(shortcutFor(press("k", { ctrlKey: true }), false, "staff")).toEqual({ type: "palette" });
    expect(shortcutFor(press("K", { metaKey: true, inField: true }), false, "admin")).toEqual({
      type: "palette",
    });
  });

  it("opens the palette with / and the help with ?", () => {
    expect(shortcutFor(press("/"), false, "admin")).toEqual({ type: "palette" });
    expect(shortcutFor(press("?"), false, "admin")).toEqual({ type: "help" });
  });

  it("ignores single keys while typing in a field", () => {
    for (const key of ["/", "?", "g"]) {
      expect(shortcutFor(press(key, { inField: true }), false, "admin")).toBeNull();
    }
    expect(shortcutFor(press("o", { inField: true }), true, "admin")).toBeNull();
  });

  it("goes to a module with g then a key", () => {
    expect(shortcutFor(press("g"), false, "admin")).toEqual({ type: "await-go" });
    expect(shortcutFor(press("o"), true, "admin")).toEqual({ type: "go", href: "/admin/orders" });
    expect(shortcutFor(press("z"), true, "admin")).toBeNull();
    expect(shortcutFor(press("o"), false, "admin")).toBeNull();
  });

  it("gives staff no shortcuts to owner-only pages", () => {
    expect(shortcutFor(press("c"), true, "staff")).toBeNull();
    expect(shortcutFor(press("c"), true, "admin")).toEqual({
      type: "go",
      href: "/admin/customers",
    });
    expect(goToFor("staff").map((target) => target.key)).not.toContain("c");
  });

  it("leaves the browser's own shortcuts alone", () => {
    expect(shortcutFor(press("g", { ctrlKey: true }), false, "admin")).toBeNull();
    expect(shortcutFor(press("k", { ctrlKey: true, altKey: true }), false, "admin")).toBeNull();
  });
});
