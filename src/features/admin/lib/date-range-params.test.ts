import { describe, expect, it } from "vitest";

import { MAX_CUSTOM_DAYS, readDateRange, writeDateRange } from "./date-range-params";

// 4 Dec 2026, 10:00 EAT
const now = new Date("2026-12-04T07:00:00Z");
const params = (query: string) => new URLSearchParams(query);

describe("readDateRange", () => {
  it("falls back to the last 30 days without a comparison", () => {
    expect(readDateRange(params(""), now)).toEqual({
      preset: "30d",
      range: { from: "2026-11-05", to: "2026-12-04" },
      comparison: null,
    });
  });

  it("uses the page's own fallback preset", () => {
    expect(readDateRange(params(""), now, "today").range).toEqual({
      from: "2026-12-04",
      to: "2026-12-04",
    });
  });

  it("reads a preset and its comparison period", () => {
    expect(readDateRange(params("range=this_month&compare=1"), now)).toEqual({
      preset: "this_month",
      range: { from: "2026-12-01", to: "2026-12-04" },
      comparison: {
        range: { from: "2026-11-01", to: "2026-11-04" },
        label: "vs same days last month",
      },
    });
  });

  it("reads custom days, cutting off the future", () => {
    expect(readDateRange(params("from=2026-11-20&to=2027-01-10&compare=1"), now)).toEqual({
      preset: "custom",
      range: { from: "2026-11-20", to: "2026-12-04" },
      comparison: {
        range: { from: "2026-11-05", to: "2026-11-19" },
        label: "vs previous 15 days",
      },
    });
  });

  it.each([
    ["an unknown preset", "range=forever"],
    ["an impossible day", "from=2026-02-30&to=2026-03-02"],
    ["a reversed range", "from=2026-11-20&to=2026-11-01"],
    ["a range that starts in the future", "from=2026-12-10&to=2026-12-12"],
    ["a range that is too long", "from=2020-01-01&to=2026-12-04"],
    ["a half-given range", "from=2026-11-01"],
  ])("ignores %s", (_, query) => {
    expect(readDateRange(params(query), now).preset).toBe("30d");
  });

  it("accepts the longest allowed custom range", () => {
    const from = new Date(Date.UTC(2026, 11, 4 - (MAX_CUSTOM_DAYS - 1))).toISOString().slice(0, 10);
    expect(readDateRange(params(`from=${from}&to=2026-12-04`), now).preset).toBe("custom");
  });

  it("prefers a valid preset over custom days", () => {
    expect(readDateRange(params("range=7d&from=2026-01-01&to=2026-01-31"), now).preset).toBe("7d");
  });
});

describe("writeDateRange", () => {
  it("switches between preset and custom days, keeping filters and dropping the page", () => {
    const custom = writeDateRange(params("range=7d&status=paid&page=2"), {
      custom: { from: "2026-11-01", to: "2026-11-15" },
    });
    expect(custom.toString()).toBe("status=paid&from=2026-11-01&to=2026-11-15");
    expect(writeDateRange(custom, { preset: "ytd" }).toString()).toBe("status=paid&range=ytd");
  });

  it("turns the comparison on and off", () => {
    const on = writeDateRange(params("range=7d"), { compare: true });
    expect(on.toString()).toBe("range=7d&compare=1");
    expect(writeDateRange(on, { compare: false }).toString()).toBe("range=7d");
  });
});
