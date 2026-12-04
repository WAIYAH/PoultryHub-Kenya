import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

import { useIsDesktop } from "../lib/use-media-query";

// The controls around a DataTable on a list page (DESIGN_SYSTEM.md §9.6 "List"): search and
// filters, the chips that show what is filtered, the bulk action bar and pagination.

const SEARCH_DELAY_MS = 300;

/** Search-as-you-type: the URL updates once typing pauses, or at once on Enter. */
function ListSearch({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [synced, setSynced] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // A saved view or "Clear all" changes the search from outside: show it.
  if (value !== synced) {
    setSynced(value);
    setDraft(value);
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  function commit(next: string) {
    clearTimeout(timer.current);
    if (next.trim() === value) return;
    // Seen already, so the URL catching up doesn't overwrite what has been typed since.
    setSynced(next.trim());
    onChange(next);
  }

  return (
    <form
      role="search"
      // Wraps onto its own line before it gets too narrow to show the placeholder.
      className="relative min-w-0 flex-1 basis-72 sm:max-w-sm"
      onSubmit={(event) => {
        event.preventDefault();
        commit(draft);
      }}
    >
      <label htmlFor="list-search" className="sr-only">
        {label}
      </label>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-500"
      />
      <input
        id="list-search"
        type="search"
        value={draft}
        placeholder={placeholder}
        enterKeyHint="search"
        maxLength={100}
        onChange={(event) => {
          const next = event.target.value;
          setDraft(next);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => commit(next), SEARCH_DELAY_MS);
        }}
        className="h-11 w-full rounded-full border border-input bg-white pr-4 pl-10 text-base text-ink-900 placeholder:text-ink-500 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      />
    </form>
  );
}

export interface FilterChip {
  id: string;
  /** "Status: Confirmed" */
  label: string;
  onRemove: () => void;
}

/**
 * Search, filter controls and active-filter chips. On phones the controls move into a bottom
 * sheet behind a "Filters" button showing how many are on.
 */
export function FilterBar({
  search,
  filters,
  chips,
  onClearAll,
  actions,
}: {
  search: { label: string; placeholder?: string; value: string; onChange: (value: string) => void };
  /** The filter controls (FilterSelect and similar). */
  filters?: ReactNode;
  chips: readonly FilterChip[];
  onClearAll: () => void;
  /** List-level actions such as "Export CSV". */
  actions?: ReactNode;
}) {
  const isDesktop = useIsDesktop();
  const [open, setOpen] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <ListSearch {...search} />
        {filters && isDesktop ? (
          <div className="flex flex-wrap items-end gap-3">{filters}</div>
        ) : null}
        {filters && !isDesktop ? (
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="outline">
                <SlidersHorizontal aria-hidden="true" />
                Filters
                {chips.length > 0 ? (
                  <span className="grid min-w-5 place-items-center rounded-full bg-forest-900 px-1.5 text-xs text-white">
                    <span className="sr-only">, </span>
                    {chips.length}
                    <span className="sr-only"> on</span>
                  </span>
                ) : null}
              </Button>
            </SheetTrigger>
            <SheetContent
              side="bottom"
              className="flex max-h-[85dvh] flex-col gap-0 rounded-t-xl bg-white p-0"
            >
              <SheetHeader className="border-b border-line px-5 py-4">
                <SheetTitle className="text-h3">Filters</SheetTitle>
                <SheetDescription className="sr-only">Narrow the list.</SheetDescription>
              </SheetHeader>
              <div className="flex flex-col gap-4 overflow-y-auto px-5 py-5">{filters}</div>
              <SheetFooter className="border-t border-line px-5 py-4">
                <div className={chips.length > 0 ? "grid grid-cols-2 gap-2" : "grid"}>
                  {chips.length > 0 ? (
                    <Button variant="outline" onClick={onClearAll}>
                      Clear all
                    </Button>
                  ) : null}
                  <Button onClick={() => setOpen(false)}>Done</Button>
                </div>
              </SheetFooter>
            </SheetContent>
          </Sheet>
        ) : null}
        {actions ? (
          <div className="flex flex-wrap items-center gap-2 md:ml-auto">{actions}</div>
        ) : null}
      </div>
      {chips.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <ul aria-label="Active filters" className="flex flex-wrap gap-2">
            {chips.map((chip) => (
              <li key={chip.id}>
                <button
                  type="button"
                  onClick={chip.onRemove}
                  aria-label={`Remove filter ${chip.label}`}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-forest-100 pr-2.5 pl-3.5 text-sm font-medium text-forest-900 hover:bg-forest-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                >
                  {chip.label}
                  <X aria-hidden="true" className="size-4" />
                </button>
              </li>
            ))}
          </ul>
          <Button variant="link" size="sm" onClick={onClearAll}>
            Clear all
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** A labelled single-choice filter. "All" (an empty value) removes it. */
export function FilterSelect({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string | undefined;
  options: readonly { value: string; label: string }[];
  onChange: (value: string | null) => void;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-ink-900">
        {label}
      </label>
      <select
        id={id}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value || null)}
        className="h-11 min-w-40 rounded-md border border-input bg-white px-3 text-base text-ink-900 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        <option value="">All</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/**
 * Actions for the selected rows. Place it after the table: it sticks to the bottom of the screen
 * while the table scrolls past, on phones and desktops alike. Its buttons sit on a dark surface,
 * so use the `outline-inverse` or `accent` button variants.
 */
export function BulkActionBar({
  count,
  onClear,
  children,
}: {
  count: number;
  onClear: () => void;
  children: ReactNode;
}) {
  return (
    <>
      {/* Always mounted, so screen readers hear the count change. */}
      <p className="sr-only" aria-live="polite">
        {count > 0 ? `${count} selected` : ""}
      </p>
      {count > 0 ? (
        <div
          role="region"
          aria-label="Bulk actions"
          data-surface="dark"
          className="sticky bottom-3 z-30 flex flex-col gap-2 rounded-lg bg-forest-950 px-4 py-3 text-white shadow-raised sm:flex-row sm:items-center sm:gap-3"
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold whitespace-nowrap">{count} selected</p>
            <Button variant="outline-inverse" size="sm" onClick={onClear}>
              Clear
            </Button>
          </div>
          <div className="flex flex-wrap gap-2 sm:ml-auto">{children}</div>
        </div>
      ) : null}
    </>
  );
}

/** "Showing 26–50 of 312", with previous and next links that keep the list's other parameters. */
export function ListPagination({
  page,
  pageSize,
  total,
  noun = "results",
}: {
  page: number;
  pageSize: number;
  total: number;
  noun?: string;
}) {
  const [params] = useSearchParams();
  if (total === 0) return null;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const first = Math.min(total, (page - 1) * pageSize + 1);
  const last = Math.min(total, page * pageSize);

  function hrefFor(target: number) {
    const next = new URLSearchParams(params);
    if (target > 1) next.set("page", String(target));
    else next.delete("page");
    const query = next.toString();
    return query ? `?${query}` : "?";
  }

  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-ink-600">
        Showing {first.toLocaleString("en-KE")}–{last.toLocaleString("en-KE")} of{" "}
        {total.toLocaleString("en-KE")} {noun}
      </p>
      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Button asChild variant="outline" size="sm">
            <Link to={hrefFor(page - 1)} rel="prev">
              <ChevronLeft aria-hidden="true" />
              Previous
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled>
            <ChevronLeft aria-hidden="true" />
            Previous
          </Button>
        )}
        <span className="text-sm whitespace-nowrap text-ink-700">
          Page {page} of {pageCount}
        </span>
        {page < pageCount ? (
          <Button asChild variant="outline" size="sm">
            <Link to={hrefFor(page + 1)} rel="next">
              Next
              <ChevronRight aria-hidden="true" />
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled>
            Next
            <ChevronRight aria-hidden="true" />
          </Button>
        )}
      </div>
    </nav>
  );
}
