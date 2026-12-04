// Date and time display in East Africa Time (DESIGN_SYSTEM.md §14, REQUIREMENTS.md KM-12).
// Timestamps are stored in UTC; everything shown to people is in Africa/Nairobi (UTC+3, no DST).

const TIME_ZONE = "Africa/Nairobi";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: TIME_ZONE,
});
const shortDateFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: TIME_ZONE,
});
const timeFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: TIME_ZONE,
});
const dayKeyFormat = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: TIME_ZONE,
});

function toDate(value: Date | string): Date {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) throw new RangeError(`Invalid date: ${String(value)}`);
  return date;
}

/** "13 Oct 2026" */
export function formatDate(value: Date | string): string {
  return dateFormat.format(toDate(value));
}

/** "Tue, 13 Oct" */
export function formatShortDate(value: Date | string): string {
  return shortDateFormat.format(toDate(value)).replace(/^(\w{3}) /, "$1, ");
}

/** "2:30 pm" */
export function formatTime(value: Date | string): string {
  return timeFormat
    .format(toDate(value))
    .replace(/\s?([ap])\.?m\.?$/i, (_, letter: string) => ` ${letter.toLowerCase()}m`);
}

/** "13 Oct 2026, 2:30 pm" */
export function formatDateTime(value: Date | string): string {
  return `${formatDate(value)}, ${formatTime(value)}`;
}

/** Calendar day in EAT as "YYYY-MM-DD", used for daily report buckets. */
export function eatDayKey(value: Date | string): string {
  return dayKeyFormat.format(toDate(value));
}

// ---------------------------------------------------------------------------
// EAT day ranges for the admin's reports and date-range picker (DESIGN_SYSTEM.md §9.6).
// EAT is a fixed UTC+3 with no daylight saving, so day keys are plain calendar arithmetic and no
// time-zone library is needed (ADR-020). A range is inclusive at both ends, in EAT calendar days.
// ---------------------------------------------------------------------------

const DAY_MS = 86_400_000;
const EAT_OFFSET_MS = 3 * 3_600_000;
const DAY_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Inclusive range of EAT calendar days, as "YYYY-MM-DD" keys. */
export interface DayRange {
  from: string;
  to: string;
}

export const DATE_RANGE_PRESETS = [
  "today",
  "7d",
  "30d",
  "this_month",
  "last_month",
  "this_quarter",
  "ytd",
] as const;

export type DateRangePreset = (typeof DATE_RANGE_PRESETS)[number];

export const DATE_RANGE_PRESET_LABELS: Record<DateRangePreset, string> = {
  today: "Today",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  this_month: "This month",
  last_month: "Last month",
  this_quarter: "This quarter",
  ytd: "Year to date",
};

/** UTC midnight of a day key's calendar date; throws for anything that isn't a real date. */
function parseDayKey(day: string): Date {
  const match = DAY_KEY.exec(day);
  if (match) {
    const [, year, month, date] = match.map(Number) as [number, number, number, number];
    const parsed = new Date(Date.UTC(year, month - 1, date));
    if (parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === date) return parsed;
  }
  throw new RangeError(`Invalid day: ${day}`);
}

function keyOf(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Whether a string is a real calendar day in "YYYY-MM-DD" form (URL parameters, form input). */
export function isDayKey(value: string): boolean {
  try {
    parseDayKey(value);
    return true;
  } catch {
    return false;
  }
}

/** "2026-12-04" plus 3 days is "2026-12-07". */
export function addDays(day: string, days: number): string {
  return keyOf(new Date(parseDayKey(day).getTime() + days * DAY_MS));
}

function lastDayOfMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

/**
 * Moves a day by whole months. A month's last day stays the last day (30 Nov → 31 Oct), and other
 * days are clamped to the target month's length (31 Mar − 1 month → 28 Feb).
 */
function addMonths(day: string, months: number): string {
  const date = parseDayKey(day);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const target = new Date(Date.UTC(year, month + months, 1));
  const targetLast = lastDayOfMonth(target.getUTCFullYear(), target.getUTCMonth());
  const isMonthEnd = date.getUTCDate() === lastDayOfMonth(year, month);
  target.setUTCDate(isMonthEnd ? targetLast : Math.min(date.getUTCDate(), targetLast));
  return keyOf(target);
}

/** Number of days in a range, counting both ends. */
export function rangeDays(range: DayRange): number {
  return (
    Math.round((parseDayKey(range.to).getTime() - parseDayKey(range.from).getTime()) / DAY_MS) + 1
  );
}

/** The EAT days a preset covers on the day `now` falls on (EAT). Every preset ends today. */
export function presetRange(preset: DateRangePreset, now: Date = new Date()): DayRange {
  const today = eatDayKey(now);
  const year = today.slice(0, 4);
  const month = Number(today.slice(5, 7));
  const startOfMonth = `${today.slice(0, 7)}-01`;
  switch (preset) {
    case "today":
      return { from: today, to: today };
    case "7d":
      return { from: addDays(today, -6), to: today };
    case "30d":
      return { from: addDays(today, -29), to: today };
    case "this_month":
      return { from: startOfMonth, to: today };
    case "last_month": {
      const from = addMonths(startOfMonth, -1);
      return { from, to: addDays(startOfMonth, -1) };
    }
    case "this_quarter": {
      const quarterMonth = String(Math.floor((month - 1) / 3) * 3 + 1).padStart(2, "0");
      return { from: `${year}-${quarterMonth}-01`, to: today };
    }
    case "ytd":
      return { from: `${year}-01-01`, to: today };
  }
}

/**
 * The period a range is compared with. Calendar presets compare with the same days one unit back
 * (this month to date with the same days last month, year to date with last year); rolling and
 * custom ranges with the same number of days immediately before.
 */
export function comparisonRange(range: DayRange, preset: DateRangePreset | "custom"): DayRange {
  const months = { this_month: 1, last_month: 1, this_quarter: 3, ytd: 12 } as const;
  if (preset in months) {
    const shift = -months[preset as keyof typeof months];
    return { from: addMonths(range.from, shift), to: addMonths(range.to, shift) };
  }
  const length = rangeDays(range);
  return { from: addDays(range.from, -length), to: addDays(range.from, -1) };
}

/** How the comparison reads next to a figure: "vs previous 30 days". */
export function comparisonLabel(range: DayRange, preset: DateRangePreset | "custom"): string {
  switch (preset) {
    case "today":
      return "vs yesterday";
    case "this_month":
      return "vs same days last month";
    case "last_month":
      return "vs the month before";
    case "this_quarter":
      return "vs same days last quarter";
    case "ytd":
      return "vs same period last year";
    default: {
      const length = rangeDays(range);
      return length === 1 ? "vs the day before" : `vs previous ${length} days`;
    }
  }
}

/** UTC instants bounding a range, start inclusive and end exclusive, for service queries. */
export function rangeBounds(range: DayRange): { start: string; end: string } {
  const start = parseDayKey(range.from).getTime() - EAT_OFFSET_MS;
  const end = parseDayKey(range.to).getTime() + DAY_MS - EAT_OFFSET_MS;
  return { start: new Date(start).toISOString(), end: new Date(end).toISOString() };
}

/** Midday EAT on a day, so formatting can't slip to a neighbouring day. */
function dayInstant(day: string): Date {
  return new Date(parseDayKey(day).getTime() + 9 * 3_600_000);
}

/** "4 Dec 2026", "1–4 Dec 2026", "28 Nov – 4 Dec 2026", "28 Dec 2025 – 4 Jan 2026" */
export function formatDayRange(range: DayRange): string {
  const end = formatDate(dayInstant(range.to));
  if (range.from === range.to) return end;
  const start = formatDate(dayInstant(range.from));
  if (range.from.slice(0, 7) === range.to.slice(0, 7)) return `${start.split(" ")[0]}–${end}`;
  if (range.from.slice(0, 4) === range.to.slice(0, 4)) {
    return `${start.split(" ").slice(0, 2).join(" ")} – ${end}`;
  }
  return `${start} – ${end}`;
}
