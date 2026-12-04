import {
  comparisonLabel,
  comparisonRange,
  DATE_RANGE_PRESETS,
  isDayKey,
  presetRange,
  rangeDays,
  type DateRangePreset,
  type DayRange,
} from "@/domain/date-ranges";
import { eatDayKey } from "@/domain/dates";

// The period a dashboard, analytics tab or report covers, kept in the URL like list filters:
// `?range=30d`, or `?from=2026-11-01&to=2026-11-30` for custom days, plus `&compare=1`.

export interface DateRangeSelection {
  preset: DateRangePreset | "custom";
  range: DayRange;
  /** Null unless "compare with the previous period" is on. */
  comparison: { range: DayRange; label: string } | null;
}

export type DateRangeChange =
  { preset: DateRangePreset } | { custom: DayRange } | { compare: boolean };

/** Longest custom range: two years keeps report queries (and the mock) quick. */
export const MAX_CUSTOM_DAYS = 731;

function isPreset(value: string | null): value is DateRangePreset {
  return (DATE_RANGE_PRESETS as readonly (string | null)[]).includes(value);
}

/** A custom range from the URL, or null when it isn't a usable one. Future days are cut off. */
function readCustom(params: URLSearchParams, today: string): DayRange | null {
  const from = params.get("from") ?? "";
  const rawTo = params.get("to") ?? "";
  if (!isDayKey(from) || !isDayKey(rawTo)) return null;
  const to = rawTo > today ? today : rawTo;
  if (from > to) return null;
  return rangeDays({ from, to }) <= MAX_CUSTOM_DAYS ? { from, to } : null;
}

export function readDateRange(
  params: URLSearchParams,
  now: Date = new Date(),
  fallback: DateRangePreset = "30d",
): DateRangeSelection {
  const rangeParam = params.get("range");
  const custom = isPreset(rangeParam) ? null : readCustom(params, eatDayKey(now));
  const preset = isPreset(rangeParam) ? rangeParam : custom ? "custom" : fallback;
  const range = custom ?? presetRange(preset === "custom" ? fallback : preset, now);
  const comparison =
    params.get("compare") === "1"
      ? { range: comparisonRange(range, preset), label: comparisonLabel(range, preset) }
      : null;
  return { preset, range, comparison };
}

/** The URL parameters after a change; other parameters (filters, sort) are kept. */
export function writeDateRange(current: URLSearchParams, change: DateRangeChange): URLSearchParams {
  const next = new URLSearchParams(current);
  if ("preset" in change) {
    next.set("range", change.preset);
    next.delete("from");
    next.delete("to");
  } else if ("custom" in change) {
    next.delete("range");
    next.set("from", change.custom.from);
    next.set("to", change.custom.to);
  } else if (change.compare) {
    next.set("compare", "1");
  } else {
    next.delete("compare");
  }
  next.delete("page");
  return next;
}
