import { useMemo } from "react";
import { useSearchParams } from "react-router";

import {
  applyView,
  readListParams,
  writeListParams,
  type ListConfig,
  type ListPatch,
  type SortState,
} from "./list-params";

/**
 * A list page's page, sort, search and filters, read from and written to the URL. `config` must
 * be a module-level constant (it's a memo dependency).
 */
export function useListState(config: ListConfig) {
  const [params, setParams] = useSearchParams();
  const state = useMemo(() => readListParams(params, config), [params, config]);

  function update(patch: ListPatch, { replace = false } = {}) {
    setParams((current) => writeListParams(current, patch, config), {
      replace,
      preventScrollReset: true,
    });
  }

  return {
    ...state,
    params,
    setPage: (page: number) => update({ page }),
    setSort: (sort: SortState) => update({ sort }),
    /** Typing replaces the history entry, so Back doesn't step through every keystroke. */
    setQuery: (query: string) => update({ query }, { replace: true }),
    setFilter: (key: string, values: readonly string[] | null) =>
      update({ filters: { [key]: values } }),
    clearAll: () =>
      update({
        query: "",
        filters: Object.fromEntries(config.filters.map((key) => [key, null])),
      }),
    applyView: (query: string) =>
      setParams((current) => applyView(current, query, config), { preventScrollReset: true }),
  };
}
