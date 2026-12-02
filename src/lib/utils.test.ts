import { afterEach, describe, expect, it, vi } from "vitest";

import { buttonVariants } from "@/components/ui/button";

import { reportClassConflicts } from "./class-conflicts";
import { cn, withDefaults } from "./utils";

describe("cn", () => {
  it("joins classes without merging them (ADR-019)", () => {
    expect(cn("px-4", undefined, null, ["py-2", { flex: true, grid: false }])).toBe(
      "px-4 py-2 flex",
    );
  });
});

describe("withDefaults", () => {
  it("returns the defaults when the caller passes nothing", () => {
    expect(withDefaults("rounded-md")).toBe("rounded-md");
    expect(withDefaults("rounded-md", "")).toBe("rounded-md");
  });

  it("lets the caller's utility replace a default of the same family", () => {
    expect(withDefaults("rounded-md", "h-64 w-full rounded-lg")).toBe("h-64 w-full rounded-lg");
    expect(withDefaults("max-w-[1200px]", "flex max-w-3xl")).toBe("flex max-w-3xl");
    expect(withDefaults("min-h-16", "min-h-20 bg-white")).toBe("min-h-20 bg-white");
    expect(withDefaults("rounded-md", "rounded")).toBe("rounded");
  });

  it("keeps defaults the caller doesn't set", () => {
    expect(withDefaults("rounded-md", "h-11 w-full")).toBe("rounded-md h-11 w-full");
    // Side-specific rounding refines the default rather than replacing it.
    expect(withDefaults("rounded-md", "rounded-t-none")).toBe("rounded-md rounded-t-none");
  });

  it("treats size-* as setting both width and height", () => {
    expect(withDefaults("h-auto w-full", "absolute inset-0 size-full")).toBe(
      "absolute inset-0 size-full",
    );
    expect(withDefaults("h-auto w-full", "aspect-[4/3] h-full")).toBe("w-full aspect-[4/3] h-full");
    expect(withDefaults("size-10", "size-14 animate-pulse")).toBe("size-14 animate-pulse");
    expect(withDefaults("size-10", "h-8")).toBe("h-8");
  });

  it("compares variants separately", () => {
    expect(withDefaults("py-14 sm:py-20 lg:py-24", "py-10 sm:py-14 lg:py-16")).toBe(
      "py-10 sm:py-14 lg:py-16",
    );
    expect(withDefaults("py-14 sm:py-20 lg:py-24", "py-10")).toBe("sm:py-20 lg:py-24 py-10");
    expect(withDefaults("max-w-prose", "lg:max-w-none")).toBe("max-w-prose lg:max-w-none");
  });

  it("treats p-*, pt-* and pb-* as replacing vertical padding", () => {
    expect(withDefaults("py-14", "pt-6 pb-10")).toBe("pt-6 pb-10");
    expect(withDefaults("py-14", "px-4")).toBe("py-14 px-4");
  });
});

describe("reportClassConflicts", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("warns once about utilities that override each other", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    reportClassConflicts("rounded-md bg-accent rounded-lg");
    reportClassConflicts("rounded-md bg-accent rounded-lg");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain('"rounded-md" would be overridden');
  });

  it("stays quiet for our type-scale tokens and for duplicates", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    reportClassConflicts("text-h2 text-ink-900 shadow-card");
    reportClassConflicts("flex items-center flex");
    expect(warn).not.toHaveBeenCalled();
  });

  it("finds no conflicts in any button variant and size combination", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const variants = [
      "default",
      "accent",
      "outline",
      "secondary",
      "outline-inverse",
      "ghost",
      "ghost-muted",
      "link",
      "destructive",
    ] as const;
    const sizes = ["sm", "default", "lg", "icon", "icon-sm"] as const;
    for (const variant of variants) {
      for (const size of sizes) reportClassConflicts(buttonVariants({ variant, size }));
    }
    expect(warn).not.toHaveBeenCalled();
  });
});
