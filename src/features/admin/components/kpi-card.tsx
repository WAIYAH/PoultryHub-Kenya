import type { ReactNode } from "react";
import { Link } from "react-router";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { describeChange } from "../lib/change";

// KPI cards (DESIGN_SYSTEM.md §9.6): label, value, the change against the comparison period as
// an arrow plus words ("▲ 12% vs previous 30 days"), and an optional sparkline. Colour is never
// the only signal: the arrow and the words carry the meaning. Staff never get money KPIs; the
// page decides which cards to show (ARCHITECTURE.md §6.2).

export interface KpiComparison {
  current: number | bigint;
  previous: number | bigint;
  /** "vs previous 30 days" */
  label: string;
  /** Whether a rise is good news (sales) or bad news (pending payments, losses). */
  goodWhen?: "up" | "down";
}

/** A decorative trend line. ADR-020: small SVG, so the KPI row never waits for the chart chunk. */
export function Sparkline({
  values,
  className,
}: {
  values: readonly number[];
  className?: string;
}) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  const points = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * 100;
      const y = 30 - ((value - min) / range) * 28;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 32"
      preserveAspectRatio="none"
      className={cn("h-8 w-full overflow-visible text-forest-700", className)}
    >
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function ChangeLine({ comparison }: { comparison: KpiComparison }) {
  const change = describeChange(comparison.current, comparison.previous);
  const good = change.direction === (comparison.goodWhen ?? "up");
  const tone =
    change.direction === "flat" ? "text-ink-600" : good ? "text-success-fg" : "text-danger";
  return (
    <dd className="text-sm">
      {change.direction === "flat" ? (
        <span className="text-ink-600">No change {comparison.label}</span>
      ) : (
        <>
          <span className={cn("font-semibold", tone)}>
            <span aria-hidden="true">{change.direction === "up" ? "▲" : "▼"} </span>
            <span className="sr-only">{change.direction === "up" ? "Up" : "Down"} </span>
            {change.amount}
          </span>{" "}
          <span className="text-ink-600">{comparison.label}</span>
        </>
      )}
    </dd>
  );
}

/** One figure. Place KpiCards inside a KpiGrid (a description list). */
export function KpiCard({
  label,
  value,
  comparison,
  trend,
  status = "success",
  href,
  hint,
}: {
  label: string;
  /** Already formatted ("KSh 412,300", "38"). */
  value: string;
  comparison?: KpiComparison | null;
  trend?: readonly number[];
  status?: "pending" | "error" | "success";
  /** The list behind the figure; the whole card links there. */
  href?: string;
  /** A short note under the value, e.g. "12 awaiting M-Pesa, 3 pay on delivery". */
  hint?: ReactNode;
}) {
  return (
    <div className="relative flex min-w-0 flex-col gap-1.5 rounded-lg bg-white p-4 shadow-card">
      <dt className="text-sm font-medium text-ink-600">
        {href ? (
          <Link
            to={href}
            className="after:absolute after:inset-0 after:rounded-lg after:content-[''] hover:text-ink-900 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {label}
          </Link>
        ) : (
          label
        )}
      </dt>
      {status === "pending" ? (
        <dd>
          <Skeleton className="h-8 w-28" />
          <span className="sr-only">Loading</span>
        </dd>
      ) : status === "error" ? (
        <dd className="text-sm text-danger">Couldn't load this figure</dd>
      ) : (
        <>
          <dd className="text-xl font-extrabold wrap-break-word text-ink-900 tabular-nums sm:text-2xl">
            {value}
          </dd>
          {hint ? <dd className="text-sm text-ink-600">{hint}</dd> : null}
          {comparison ? <ChangeLine comparison={comparison} /> : null}
          {trend ? (
            <dd className="mt-1">
              <Sparkline values={trend} />
            </dd>
          ) : null}
        </>
      )}
    </div>
  );
}

/** The KPI row: 2 per row on phones and tablets, 4 from 1024 px (DESIGN_SYSTEM.md §9.6). */
export function KpiGrid({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</dl>
    </div>
  );
}
