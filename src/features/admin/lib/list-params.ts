// A list's state lives in the URL (DESIGN_SYSTEM.md §9.6): page, sort, search and filters, so a
// filtered list can be bookmarked, shared with a colleague and restored with the back button.
// Values come from the address bar, so each one is validated against the list's own config.

export type SortDirection = "asc" | "desc";

export interface SortState {
  id: string;
  dir: SortDirection;
}

export interface ListConfig {
  /** URL keys this list filters on, e.g. ["status", "method"]. */
  filters: readonly string[];
  /** Column ids the service can sort by. */
  sortable: readonly string[];
  defaultSort: SortState | null;
}

export interface ListParams {
  page: number;
  sort: SortState | null;
  query: string;
  filters: Record<string, string[]>;
}

export interface ListPatch {
  page?: number;
  sort?: SortState | null;
  query?: string;
  /** null or [] removes a filter. */
  filters?: Record<string, readonly string[] | null>;
}

/** Search text is capped; a longer query is almost certainly a paste gone wrong. */
export const MAX_QUERY_LENGTH = 100;
const MAX_PAGE = 10_000;

function readPage(raw: string | null): number {
  if (raw === null || !/^\d{1,5}$/.test(raw)) return 1;
  const page = Number(raw);
  return page >= 1 && page <= MAX_PAGE ? page : 1;
}

function readSort(raw: string | null, config: ListConfig): SortState | null {
  if (raw) {
    const dir: SortDirection = raw.startsWith("-") ? "desc" : "asc";
    const id = raw.replace(/^-/, "");
    if (config.sortable.includes(id)) return { id, dir };
  }
  return config.defaultSort;
}

function writeSort(sort: SortState): string {
  return sort.dir === "desc" ? `-${sort.id}` : sort.id;
}

/** The list's state from the current URL; anything invalid falls back to the defaults. */
export function readListParams(params: URLSearchParams, config: ListConfig): ListParams {
  const filters: Record<string, string[]> = {};
  for (const key of config.filters) {
    const values = [...new Set(params.getAll(key).filter((value) => value.trim() !== ""))];
    if (values.length > 0) filters[key] = values;
  }
  return {
    page: readPage(params.get("page")),
    sort: readSort(params.get("sort"), config),
    query: (params.get("q") ?? "").trim().slice(0, MAX_QUERY_LENGTH),
    filters,
  };
}

/**
 * The URL parameters after a change. Changing the search, sort or filters returns to page 1, so
 * nobody lands on an empty page 9 of a list that now has two pages. Other parameters (a date
 * range, say) are kept.
 */
export function writeListParams(
  current: URLSearchParams,
  patch: ListPatch,
  config: ListConfig,
): URLSearchParams {
  const next = new URLSearchParams(current);
  if (patch.query !== undefined) {
    const query = patch.query.trim().slice(0, MAX_QUERY_LENGTH);
    if (query) next.set("q", query);
    else next.delete("q");
  }
  if (patch.sort !== undefined) {
    const isDefault =
      patch.sort?.id === config.defaultSort?.id && patch.sort?.dir === config.defaultSort?.dir;
    if (patch.sort === null || isDefault) next.delete("sort");
    else next.set("sort", writeSort(patch.sort));
  }
  for (const [key, values] of Object.entries(patch.filters ?? {})) {
    next.delete(key);
    for (const value of new Set(values ?? [])) next.append(key, value);
  }
  const page = patch.page ?? 1;
  if (page > 1) next.set("page", String(page));
  else next.delete("page");
  return next;
}

/**
 * The part of a URL that defines which rows a list shows (search and filters, not page or sort),
 * in a stable order. Two URLs showing the same rows give the same string, so a saved view is
 * "active" whatever page or sort order the list is on.
 */
export function viewKey(params: URLSearchParams, config: ListConfig): string {
  const { query, filters } = readListParams(params, config);
  const parts = Object.keys(filters)
    .sort()
    .flatMap((key) => [...(filters[key] ?? [])].sort().map((value) => [key, value]));
  if (query) parts.unshift(["q", query]);
  return new URLSearchParams(parts).toString();
}

/** Applies a saved view's query, replacing the current search and filters. */
export function applyView(
  current: URLSearchParams,
  viewQuery: string,
  config: ListConfig,
): URLSearchParams {
  const view = readListParams(new URLSearchParams(viewQuery), config);
  const cleared = Object.fromEntries(config.filters.map((key) => [key, view.filters[key] ?? null]));
  return writeListParams(current, { query: view.query, filters: cleared }, config);
}
