import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router";

import type { DateRangePreset } from "@/domain/date-ranges";

import { readDateRange, writeDateRange, type DateRangeChange } from "./date-range-params";

/**
 * The page's reporting period from the URL, and a function to change it. "Today" is worked out
 * when the URL changes, which is enough for pages people reload during the day.
 */
export function useDateRange(fallback: DateRangePreset = "30d") {
  const [params, setParams] = useSearchParams();
  const selection = useMemo(() => readDateRange(params, new Date(), fallback), [params, fallback]);
  const change = useCallback(
    (next: DateRangeChange) =>
      setParams((current) => writeDateRange(current, next), { preventScrollReset: true }),
    [setParams],
  );
  return [selection, change] as const;
}
