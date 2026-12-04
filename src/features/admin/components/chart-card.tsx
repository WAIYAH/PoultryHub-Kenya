import { BarChart3, RotateCw, Table2 } from "lucide-react";
import { Suspense, useId, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

// A chart with its words and its numbers (DESIGN_SYSTEM.md §9.6): one message per chart, stated
// in a sentence under the title, and a table view of the same data, so nothing depends on seeing
// the chart. The chart itself comes from ./lazy-charts and loads only while the chart view is on.

export interface ChartTableColumn {
  header: string;
  align?: "start" | "end";
}

export interface ChartTable {
  columns: readonly ChartTableColumn[];
  rows: readonly (readonly ReactNode[])[];
}

type View = "chart" | "table";

function ViewToggle({ view, onChange }: { view: View; onChange: (view: View) => void }) {
  const options = [
    { value: "chart", label: "Chart", icon: BarChart3 },
    { value: "table", label: "Table", icon: Table2 },
  ] as const;
  return (
    <div role="group" aria-label="Show as" className="flex shrink-0 rounded-full bg-cream-100 p-1">
      {options.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={view === value}
          onClick={() => onChange(value)}
          className={cn(
            "inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            view === value
              ? "bg-white text-forest-900 shadow-xs"
              : "text-ink-600 hover:text-ink-900",
          )}
        >
          <Icon aria-hidden="true" className="size-4" />
          {label}
        </button>
      ))}
    </div>
  );
}

function DataTableView({ caption, table }: { caption: string; table: ChartTable }) {
  return (
    <div
      role="region"
      aria-label={`${caption}, as a table`}
      // Focusable so keyboard users can scroll a long table inside the card (axe).
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      className="h-full overflow-auto rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 bg-white">
          <tr className="border-b border-line">
            {table.columns.map((column) => (
              <th
                key={column.header}
                scope="col"
                className={cn(
                  "px-3 py-2 text-xs font-semibold tracking-wide text-ink-600 uppercase",
                  column.align === "end" ? "text-right" : "text-left",
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {table.rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((value, index) => (
                <td
                  key={index}
                  className={cn(
                    "px-3 py-2",
                    table.columns[index]?.align === "end"
                      ? "text-right whitespace-nowrap tabular-nums"
                      : "text-left",
                  )}
                >
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ChartCard({
  title,
  summary,
  status,
  onRetry,
  emptyText,
  table,
  children,
  height = "h-64",
  className,
}: {
  title: string;
  /** The chart's one message, as a sentence: "Sales rose 12% to KSh 412,300." */
  summary?: string;
  status: "pending" | "error" | "success";
  onRetry?: () => void;
  /** When set (and loaded), shown instead of the chart: "No sales in this period." */
  emptyText?: string | null;
  table: ChartTable;
  /** The chart, from ./lazy-charts. */
  children: ReactNode;
  /** The frame's fixed height, so the page doesn't jump as charts load. */
  height?: "h-56" | "h-64" | "h-80";
  className?: string;
}) {
  const [view, setView] = useState<View>("chart");
  const titleId = useId();
  const summaryId = useId();
  const ready = status === "success" && !emptyText;

  let body: ReactNode;
  if (status === "pending") {
    body = (
      <div className="flex h-full flex-col justify-end gap-2" aria-busy="true">
        <span className="sr-only">Loading {title.toLowerCase()}</span>
        <Skeleton className="h-full w-full" />
      </div>
    );
  } else if (status === "error") {
    body = (
      <div
        role="alert"
        className="flex h-full flex-col items-center justify-center gap-3 text-center"
      >
        <p className="text-sm text-ink-700">We couldn't load this chart.</p>
        {onRetry ? (
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RotateCw aria-hidden="true" />
            Try again
          </Button>
        ) : null}
      </div>
    );
  } else if (emptyText) {
    body = (
      <p className="flex h-full items-center justify-center text-center text-sm text-ink-600">
        {emptyText}
      </p>
    );
  } else if (view === "table") {
    body = <DataTableView caption={title} table={table} />;
  } else {
    body = <Suspense fallback={<Skeleton className="h-full w-full" />}>{children}</Suspense>;
  }

  return (
    <section
      aria-labelledby={titleId}
      aria-describedby={summary && ready ? summaryId : undefined}
      className={cn(
        "flex min-w-0 flex-col gap-4 rounded-lg bg-white p-4 shadow-card sm:p-5",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id={titleId} className="text-h3 text-ink-900">
            {title}
          </h2>
          {summary && ready ? (
            <p id={summaryId} className="text-sm text-ink-600">
              {summary}
            </p>
          ) : null}
        </div>
        {ready ? <ViewToggle view={view} onChange={setView} /> : null}
      </div>
      <div className={height}>{body}</div>
    </section>
  );
}
