import { describe, expect, it } from "vitest";

import {
  applyView,
  MAX_QUERY_LENGTH,
  readListParams,
  viewKey,
  writeListParams,
  type ListConfig,
} from "./list-params";

const config: ListConfig = {
  filters: ["status", "method"],
  sortable: ["placed_at", "total"],
  defaultSort: { id: "placed_at", dir: "desc" },
};

const params = (query: string) => new URLSearchParams(query);

describe("readListParams", () => {
  it("returns the defaults for an empty URL", () => {
    expect(readListParams(params(""), config)).toEqual({
      page: 1,
      sort: { id: "placed_at", dir: "desc" },
      query: "",
      filters: {},
    });
  });

  it("reads page, sort, search and repeated filters", () => {
    expect(
      readListParams(
        params("page=3&sort=total&q=+wanjiru+&status=confirmed&status=processing"),
        config,
      ),
    ).toEqual({
      page: 3,
      sort: { id: "total", dir: "asc" },
      query: "wanjiru",
      filters: { status: ["confirmed", "processing"] },
    });
  });

  it.each(["0", "-2", "1.5", "abc", "99999999"])("ignores the invalid page %j", (page) => {
    expect(readListParams(params(`page=${page}`), config).page).toBe(1);
  });

  it("ignores sorting by a column the service can't sort", () => {
    expect(readListParams(params("sort=-password"), config).sort).toEqual(config.defaultSort);
  });

  it("ignores unknown filter keys, blanks and duplicates", () => {
    expect(
      readListParams(params("role=admin&status=&status=paid&status=paid"), config).filters,
    ).toEqual({ status: ["paid"] });
  });

  it("caps the search text", () => {
    const long = "x".repeat(MAX_QUERY_LENGTH + 50);
    expect(readListParams(params(`q=${long}`), config).query).toHaveLength(MAX_QUERY_LENGTH);
  });
});

describe("writeListParams", () => {
  it("returns to page 1 when the filters change, keeping other parameters", () => {
    const next = writeListParams(
      params("page=4&range=30d"),
      { filters: { status: ["confirmed"] } },
      config,
    );
    expect(next.toString()).toBe("range=30d&status=confirmed");
  });

  it("writes a page change on its own", () => {
    expect(writeListParams(params("status=paid"), { page: 2 }, config).toString()).toBe(
      "status=paid&page=2",
    );
  });

  it("writes descending sorts with a minus and drops the default sort", () => {
    expect(
      writeListParams(params(""), { sort: { id: "total", dir: "desc" } }, config).get("sort"),
    ).toBe("-total");
    expect(
      writeListParams(params("sort=total"), { sort: { id: "placed_at", dir: "desc" } }, config).has(
        "sort",
      ),
    ).toBe(false);
  });

  it("removes a filter given null or an empty list, and an empty search", () => {
    const next = writeListParams(
      params("status=paid&method=mpesa&q=ken"),
      { filters: { status: null, method: [] }, query: "  " },
      config,
    );
    expect(next.toString()).toBe("");
  });
});

describe("saved views", () => {
  it("matches whatever the page and sort order", () => {
    expect(viewKey(params("method=cash&status=paid&page=3&sort=total"), config)).toBe(
      viewKey(params("status=paid&method=cash"), config),
    );
  });

  it("tells different filters apart", () => {
    expect(viewKey(params("status=paid"), config)).not.toBe(
      viewKey(params("status=pending"), config),
    );
    expect(viewKey(params(""), config)).toBe("");
  });

  it("replaces the search and filters when applying a view, keeping the date range", () => {
    const next = applyView(params("q=ken&method=cash&page=2&range=7d"), "status=confirmed", config);
    expect(next.toString()).toBe("range=7d&status=confirmed");
  });
});
