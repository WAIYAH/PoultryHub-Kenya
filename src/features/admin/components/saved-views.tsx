import { BookmarkPlus, X } from "lucide-react";
import { useId, useState } from "react";
import { Link, useSearchParams } from "react-router";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

import { applyView, viewKey, type ListConfig } from "../lib/list-params";

// Saved views on lists (ADM-30): ready-made ones from code ("Today's deliveries") and views a
// team member saves from the filters they've set. Saved views are a convenience on this device
// only, kept in localStorage; there's no table for them (DATABASE.md), so they never sync.

export interface SavedView {
  id: string;
  label: string;
  /** The search and filters the view applies, e.g. "status=confirmed&fulfilment=delivery". */
  query: string;
}

const STORAGE_PREFIX = "phk-admin-views:";
const MAX_LABEL_LENGTH = 40;
const MAX_CUSTOM_VIEWS = 12;

function isSavedView(value: unknown): value is SavedView {
  if (typeof value !== "object" || value === null) return false;
  const view = value as Record<string, unknown>;
  return (
    typeof view.id === "string" && typeof view.label === "string" && typeof view.query === "string"
  );
}

function readCustomViews(listId: string): SavedView[] {
  try {
    const parsed: unknown = JSON.parse(
      window.localStorage.getItem(STORAGE_PREFIX + listId) ?? "[]",
    );
    return Array.isArray(parsed) ? parsed.filter(isSavedView).slice(0, MAX_CUSTOM_VIEWS) : [];
  } catch {
    return []; // unreadable or unavailable storage: no custom views
  }
}

function writeCustomViews(listId: string, views: SavedView[]) {
  try {
    window.localStorage.setItem(STORAGE_PREFIX + listId, JSON.stringify(views));
  } catch {
    // Storage unavailable (private mode, full): the view lasts until the page is reloaded.
  }
}

function SaveViewButton({ onSave }: { onSave: (label: string) => void }) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const inputId = useId();
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setLabel("");
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm">
          <BookmarkPlus aria-hidden="true" />
          Save view
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end">
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            const name = label.trim();
            if (!name) return;
            onSave(name);
            setOpen(false);
            setLabel("");
          }}
        >
          <label htmlFor={inputId} className="text-sm font-medium text-ink-900">
            Name this view
          </label>
          <input
            id={inputId}
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            maxLength={MAX_LABEL_LENGTH}
            required
            placeholder="e.g. Unpaid deliveries"
            className="h-11 w-full rounded-md border border-input bg-white px-3 text-base text-ink-900 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          />
          <p className="text-xs text-ink-600">Saved on this device only.</p>
          <Button type="submit" size="sm">
            Save view
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Tabs for a list's saved views, as links: each one is a URL, so Back works and a view can be
 * bookmarked. The tab whose filters match the current ones is marked current; when none does and
 * some filters are on, "Save view" keeps them as a new tab.
 */
export function SavedViewTabs({
  listId,
  views,
  config,
}: {
  /** Separates each list's saved views ("orders"). */
  listId: string;
  /** Ready-made views; the first is usually "All" with an empty query. */
  views: readonly SavedView[];
  config: ListConfig;
}) {
  const [params] = useSearchParams();
  const [custom, setCustom] = useState(() => readCustomViews(listId));
  const current = viewKey(params, config);
  const keyOf = (view: SavedView) => viewKey(new URLSearchParams(view.query), config);
  const all = [...views, ...custom];
  const active = all.find((view) => keyOf(view) === current);

  function save(views: SavedView[]) {
    setCustom(views);
    writeCustomViews(listId, views);
  }

  return (
    <div className="flex items-center gap-2 border-b border-line">
      <nav aria-label="Saved views" className="min-w-0 flex-1 overflow-x-auto">
        <ul className="flex">
          {all.map((view) => {
            const isActive = view === active;
            const isCustom = custom.includes(view);
            return (
              <li key={view.id} className="flex shrink-0 items-center">
                <Link
                  to={`?${applyView(params, view.query, config).toString()}`}
                  aria-current={isActive ? "page" : undefined}
                  preventScrollReset
                  className={cn(
                    "-mb-px inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset",
                    isActive
                      ? "border-forest-800 text-forest-900"
                      : "border-transparent text-ink-600 hover:text-ink-900",
                  )}
                >
                  {view.label}
                </Link>
                {isCustom ? (
                  <button
                    type="button"
                    aria-label={`Remove the saved view ${view.label}`}
                    onClick={() => save(custom.filter((other) => other !== view))}
                    className="-ml-1.5 grid size-8 place-items-center rounded-full text-ink-500 hover:bg-accent hover:text-ink-900 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <X aria-hidden="true" className="size-3.5" />
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      </nav>
      {!active && current && custom.length < MAX_CUSTOM_VIEWS ? (
        <SaveViewButton
          onSave={(label) =>
            save([...custom, { id: `custom-${Date.now().toString(36)}`, label, query: current }])
          }
        />
      ) : null}
    </div>
  );
}
