// Period-over-period change for KPI cards and summaries (DESIGN_SYSTEM.md §9.6:
// "▲ 12% vs previous 30 days").

export type ChangeDirection = "up" | "down" | "flat";

export interface Change {
  direction: ChangeDirection;
  /** "12%", "<1%", "from 0"; empty when flat. */
  amount: string;
}

/** How `current` compares with `previous` (counts, or money in minor units: the ratio is the same). */
export function describeChange(current: number | bigint, previous: number | bigint): Change {
  const now = Number(current);
  const before = Number(previous);
  if (!Number.isFinite(now) || !Number.isFinite(before)) {
    throw new RangeError("Change needs two finite numbers.");
  }
  if (now === before) return { direction: "flat", amount: "" };
  const direction = now > before ? "up" : "down";
  if (before === 0) return { direction, amount: "from 0" };
  const percent = (Math.abs(now - before) / Math.abs(before)) * 100;
  const rounded = Math.round(percent);
  return { direction, amount: rounded === 0 ? "<1%" : `${rounded.toLocaleString("en-KE")}%` };
}

/** "Up 12% vs previous 30 days", for screen readers and plain-text summaries. */
export function changeSentence(change: Change, comparison: string): string {
  if (change.direction === "flat") return `No change ${comparison}`;
  return `${change.direction === "up" ? "Up" : "Down"} ${change.amount} ${comparison}`;
}
