import { ArrowDown, ArrowUp, ArrowUpDown, CheckIcon, MinusIcon } from "lucide-react";
import { Checkbox as CheckboxPrimitive } from "radix-ui";
import { useId, type ComponentProps, type ReactNode } from "react";
import { Link } from "react-router";

import { ErrorState } from "@/components/shared/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import type { SortDirection, SortState } from "../lib/list-params";
import { useIsDesktop } from "../lib/use-media-query";

// The admin's list table (DESIGN_SYSTEM.md §9.6, ADR-020). Rows arrive already paged, sorted and
// filtered by the admin service, so this only renders them: a real <table> from 768 px, and
// cards below it showing the few fields that matter on a phone.

export interface DataTableColumn<Row> {
  /** Also the sort key the service understands. */
  id: string;
  header: string;
  cell: (row: Row) => ReactNode;
  sortable?: boolean;
  /** The first direction when sorting starts on this column (dates usually start newest). */
  firstSort?: SortDirection;
  /** How the phone sort menu names each direction, e.g. ["Oldest first", "Newest first"]. */
  sortLabels?: readonly [asc: string, desc: string];
  /** Numbers and money align to the end, with tabular figures. */
  align?: "start" | "end";
  /**
   * Its place on a phone card: the title (linked to the row), the top corner (a status or a
   * total), a labelled field, or left out. Defaults to "field".
   */
  card?: "title" | "aside" | "field" | "none";
  /** Keeps the header for screen readers only (an actions column). */
  hideHeader?: boolean;
  /** Keeps the value on one line in the table (dates, phone numbers). */
  nowrap?: boolean;
}

export interface DataTableSelection {
  selected: ReadonlySet<string>;
  onChange: (selected: Set<string>) => void;
}

export interface DataTableProps<Row> {
  /** What the table lists ("Orders"): the caption, and the name of the list on phones. */
  caption: string;
  columns: readonly DataTableColumn<Row>[];
  rows: readonly Row[] | undefined;
  rowKey: (row: Row) => string;
  /** Names a row in its checkbox label ("order PH010245"). */
  rowLabel: (row: Row) => string;
  /** Where a row leads. Its title cell becomes the link; on a phone the whole card does. */
  rowHref?: (row: Row) => string;
  status: "pending" | "error" | "success";
  onRetry?: () => void;
  /** Shown instead of the table when a loaded page has no rows. */
  empty: ReactNode;
  sort?: SortState | null;
  onSortChange?: (sort: SortState) => void;
  selection?: DataTableSelection;
  /** Placeholder rows while loading. */
  skeletonRows?: number;
}

/**
 * Row selection: a 20 px box with a 40 px touch target (WCAG 2.5.8), and a dash when only some
 * rows on the page are selected. Admin-only, so the shared Checkbox (and the shop) stay as they are.
 */
function SelectCheckbox({
  className,
  checked,
  ...props
}: ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      checked={checked}
      className={cn(
        "relative grid size-5 shrink-0 place-content-center rounded-[5px] border border-input bg-white shadow-xs outline-none after:absolute after:-inset-2.5 after:content-[''] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator className="grid place-content-center">
        {checked === "indeterminate" ? (
          <MinusIcon aria-hidden="true" className="size-3.5" />
        ) : (
          <CheckIcon aria-hidden="true" className="size-3.5" />
        )}
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

function titleColumn<Row>(columns: readonly DataTableColumn<Row>[]) {
  return columns.find((column) => column.card === "title") ?? columns[0];
}

function nextSort(
  column: { id: string; firstSort?: SortDirection },
  sort?: SortState | null,
): SortState {
  if (sort?.id === column.id) return { id: column.id, dir: sort.dir === "asc" ? "desc" : "asc" };
  return { id: column.id, dir: column.firstSort ?? "asc" };
}

function usePageSelection<Row>(
  rows: readonly Row[],
  rowKey: (row: Row) => string,
  selection?: DataTableSelection,
) {
  const ids = rows.map(rowKey);
  const count = ids.filter((id) => selection?.selected.has(id)).length;
  const all: boolean | "indeterminate" =
    count === 0 ? false : count === ids.length ? true : "indeterminate";
  return {
    all,
    toggleAll: () => {
      if (!selection) return;
      const next = new Set(selection.selected);
      for (const id of ids) {
        if (all === true) next.delete(id);
        else next.add(id);
      }
      selection.onChange(next);
    },
    toggle: (id: string, checked: boolean) => {
      if (!selection) return;
      const next = new Set(selection.selected);
      if (checked) next.add(id);
      else next.delete(id);
      selection.onChange(next);
    },
  };
}

function SortIcon({ dir }: { dir: SortDirection | null }) {
  const Icon = dir === "asc" ? ArrowUp : dir === "desc" ? ArrowDown : ArrowUpDown;
  return (
    <Icon
      aria-hidden="true"
      className={cn("size-3.5 shrink-0", dir ? "text-forest-800" : "text-ink-400")}
    />
  );
}

function TitleCell({ href, children }: { href?: string; children: ReactNode }) {
  if (!href) return <span className="font-semibold text-ink-900">{children}</span>;
  return (
    <Link
      to={href}
      className="rounded-sm font-semibold text-forest-800 underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      {children}
    </Link>
  );
}

function TableView<Row>({
  caption,
  columns,
  rows,
  rowKey,
  rowLabel,
  rowHref,
  status,
  sort,
  onSortChange,
  selection,
  skeletonRows = 8,
}: DataTableProps<Row> & { rows: readonly Row[] }) {
  const pageSelection = usePageSelection(rows, rowKey, selection);
  const title = titleColumn(columns);
  const pending = status === "pending";

  return (
    <div
      role="region"
      aria-label={caption}
      // Focusable so keyboard users can scroll a table wider than the screen (axe).
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      className="overflow-x-auto rounded-lg bg-white shadow-card focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <table className="w-full text-left text-sm" aria-busy={pending || undefined}>
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-line bg-cream-50">
          <tr>
            {selection ? (
              <th scope="col" className="w-12 px-4 py-3">
                <SelectCheckbox
                  aria-label="Select all rows on this page"
                  checked={pageSelection.all}
                  onCheckedChange={pageSelection.toggleAll}
                  disabled={pending || rows.length === 0}
                />
              </th>
            ) : null}
            {columns.map((column) => {
              const dir = sort?.id === column.id ? sort.dir : null;
              const canSort = column.sortable && onSortChange;
              return (
                <th
                  key={column.id}
                  scope="col"
                  aria-sort={dir ? (dir === "asc" ? "ascending" : "descending") : undefined}
                  className={cn(
                    "px-4 py-3 text-xs font-semibold tracking-wide whitespace-nowrap text-ink-600 uppercase",
                    column.align === "end" ? "text-right" : "text-left",
                  )}
                >
                  {column.hideHeader ? (
                    <span className="sr-only">{column.header}</span>
                  ) : canSort ? (
                    <button
                      type="button"
                      onClick={() => onSortChange(nextSort(column, sort))}
                      className="-mx-1 inline-flex min-h-6 items-center gap-1 rounded-sm px-1 uppercase hover:text-ink-900 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      {column.header}
                      <SortIcon dir={dir} />
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {pending
            ? Array.from({ length: skeletonRows }, (_, index) => (
                <tr key={index}>
                  {selection ? <td className="px-4 py-3.5" /> : null}
                  {columns.map((column) => (
                    <td key={column.id} className="px-4 py-3.5">
                      <Skeleton className="h-4 w-24 max-w-full" />
                    </td>
                  ))}
                </tr>
              ))
            : rows.map((row) => {
                const id = rowKey(row);
                const selected = selection?.selected.has(id) ?? false;
                return (
                  <tr
                    key={id}
                    aria-selected={selection ? selected : undefined}
                    className={selected ? "bg-forest-50" : "hover:bg-cream-50"}
                  >
                    {selection ? (
                      <td className="px-4 py-3">
                        <SelectCheckbox
                          aria-label={`Select ${rowLabel(row)}`}
                          checked={selected}
                          onCheckedChange={(checked) => pageSelection.toggle(id, checked === true)}
                        />
                      </td>
                    ) : null}
                    {columns.map((column) => (
                      <td
                        key={column.id}
                        className={cn(
                          "px-4 py-3 align-middle",
                          column.align === "end"
                            ? "text-right whitespace-nowrap tabular-nums"
                            : column.nowrap
                              ? "text-left whitespace-nowrap"
                              : "text-left",
                        )}
                      >
                        {column === title ? (
                          <TitleCell href={rowHref?.(row)}>{column.cell(row)}</TitleCell>
                        ) : (
                          column.cell(row)
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}
        </tbody>
      </table>
    </div>
  );
}

function SortMenu<Row>({
  columns,
  sort,
  onSortChange,
}: {
  columns: readonly DataTableColumn<Row>[];
  sort?: SortState | null;
  onSortChange: (sort: SortState) => void;
}) {
  const sortable = columns.filter((column) => column.sortable);
  if (sortable.length === 0) return null;
  return (
    <label className="flex items-center gap-2 text-sm font-medium text-ink-700">
      Sort
      <select
        value={sort ? `${sort.id}:${sort.dir}` : ""}
        onChange={(event) => {
          const [id = "", dir] = event.target.value.split(":");
          onSortChange({ id, dir: dir === "desc" ? "desc" : "asc" });
        }}
        className="h-11 min-w-0 flex-1 rounded-md border border-input bg-white px-3 text-base text-ink-900 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        {sort ? null : <option value="">Default order</option>}
        {sortable.flatMap((column) => {
          const [asc, desc] = column.sortLabels ?? [
            `${column.header}, low to high`,
            `${column.header}, high to low`,
          ];
          return [
            <option key={`${column.id}:asc`} value={`${column.id}:asc`}>
              {asc}
            </option>,
            <option key={`${column.id}:desc`} value={`${column.id}:desc`}>
              {desc}
            </option>,
          ];
        })}
      </select>
    </label>
  );
}

function CardView<Row>({
  caption,
  columns,
  rows,
  rowKey,
  rowLabel,
  rowHref,
  status,
  sort,
  onSortChange,
  selection,
  skeletonRows = 5,
}: DataTableProps<Row> & { rows: readonly Row[] }) {
  const pageSelection = usePageSelection(rows, rowKey, selection);
  const selectAllId = useId();
  const title = titleColumn(columns);
  const asides = columns.filter((column) => column.card === "aside");
  const fields = columns.filter(
    (column) => column !== title && (column.card ?? "field") === "field",
  );
  const pending = status === "pending";

  return (
    <div className="flex flex-col gap-3">
      {(selection && !pending) || onSortChange ? (
        <div className="flex flex-col gap-3">
          {onSortChange ? (
            <SortMenu columns={columns} sort={sort} onSortChange={onSortChange} />
          ) : null}
          {selection && !pending && rows.length > 0 ? (
            <div className="flex min-h-11 items-center gap-3 px-1">
              <SelectCheckbox
                id={selectAllId}
                checked={pageSelection.all}
                onCheckedChange={pageSelection.toggleAll}
              />
              <label htmlFor={selectAllId} className="text-sm font-medium text-ink-700">
                Select all on this page
              </label>
            </div>
          ) : null}
        </div>
      ) : null}
      <ul aria-label={caption} aria-busy={pending || undefined} className="flex flex-col gap-3">
        {pending
          ? Array.from({ length: skeletonRows }, (_, index) => (
              <li key={index} className="flex flex-col gap-3 rounded-lg bg-white p-4 shadow-card">
                <Skeleton className="h-5 w-1/2" />
                <Skeleton className="h-4 w-3/4" />
              </li>
            ))
          : rows.map((row) => {
              const id = rowKey(row);
              const href = rowHref?.(row);
              const selected = selection?.selected.has(id) ?? false;
              return (
                <li
                  key={id}
                  className={cn(
                    "relative flex items-start gap-3 rounded-lg p-4 shadow-card",
                    selected ? "bg-forest-50" : "bg-white",
                  )}
                >
                  {selection ? (
                    <SelectCheckbox
                      aria-label={`Select ${rowLabel(row)}`}
                      checked={selected}
                      onCheckedChange={(checked) => pageSelection.toggle(id, checked === true)}
                      // Above the card's stretched link, so ticking doesn't open the row.
                      className="z-10 mt-0.5"
                    />
                  ) : null}
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 font-semibold wrap-break-word text-ink-900">
                        {title && href ? (
                          <Link
                            to={href}
                            className="text-forest-800 after:absolute after:inset-0 after:rounded-lg after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
                          >
                            {title.cell(row)}
                          </Link>
                        ) : (
                          title?.cell(row)
                        )}
                      </p>
                      {asides.length > 0 ? (
                        <div className="flex shrink-0 flex-col items-end gap-1 text-sm tabular-nums">
                          {asides.map((column) => (
                            <div key={column.id}>{column.cell(row)}</div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                    {fields.length > 0 ? (
                      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                        {fields.map((column) => (
                          <div key={column.id} className="flex min-w-0 flex-col">
                            <dt className="text-xs text-ink-600">{column.header}</dt>
                            <dd className="wrap-break-word text-ink-900">{column.cell(row)}</dd>
                          </div>
                        ))}
                      </dl>
                    ) : null}
                  </div>
                </li>
              );
            })}
      </ul>
    </div>
  );
}

export function DataTable<Row>(props: DataTableProps<Row>) {
  const isDesktop = useIsDesktop();
  const { status, rows = [], empty, onRetry, caption } = props;

  if (status === "error") {
    return (
      <ErrorState
        title={`We couldn't load the ${caption.toLowerCase()}`}
        description="Check your connection and try again. Nothing has been changed."
        onRetry={onRetry}
      />
    );
  }
  if (status === "success" && rows.length === 0) return empty;
  return isDesktop ? <TableView {...props} rows={rows} /> : <CardView {...props} rows={rows} />;
}
