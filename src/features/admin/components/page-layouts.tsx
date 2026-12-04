import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { cn } from "@/lib/utils";

// Page templates (DESIGN_SYSTEM.md §9.6): the header every admin page starts with, and the
// detail layout (header, main column, side panel). List, dashboard and form pages compose the
// other kit components under an AdminPageHeader.

/** Title, an optional count or note, and the page's primary actions. */
export function AdminPageHeader({
  title,
  meta,
  description,
  actions,
}: {
  title: string;
  /** Next to the title: "312 orders". */
  meta?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-h1 text-ink-900">{title}</h1>
          {meta ? <p className="text-sm font-medium text-ink-600">{meta}</p> : null}
        </div>
        {description ? <p className="max-w-prose text-ink-600">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export interface DetailFact {
  label: string;
  value: ReactNode;
}

/**
 * The top of a record's page: back link, number and status, key facts and actions. On phones the
 * actions move into a bar fixed to the bottom of the screen, within thumb reach; the layout
 * leaves room for it.
 */
export function DetailHeader({
  back,
  title,
  status,
  facts = [],
  actions,
}: {
  back: { href: string; label: string };
  title: string;
  status?: ReactNode;
  facts?: readonly DetailFact[];
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4">
      <Link
        to={back.href}
        className="inline-flex min-h-9 w-fit items-center gap-1 rounded-sm text-sm font-semibold text-forest-800 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <ChevronLeft aria-hidden="true" className="size-4" />
        {back.label}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-h1 wrap-break-word text-ink-900">{title}</h1>
            {status}
          </div>
          {facts.length > 0 ? (
            <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {facts.map((fact) => (
                <div key={fact.label} className="flex flex-col">
                  <dt className="text-ink-600">{fact.label}</dt>
                  <dd className="font-medium text-ink-900">{fact.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
        {actions ? (
          <div
            role="group"
            aria-label="Actions"
            className="flex flex-wrap items-center gap-2 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-30 max-md:justify-end max-md:border-t max-md:border-line max-md:bg-white max-md:px-4 max-md:py-3 max-md:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-md:shadow-overlay"
          >
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** A titled card in a detail page's side panel (customer, payment, timeline). */
export function DetailPanel({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-lg bg-white p-4 shadow-card sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-ink-900">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/**
 * Header on top; main content and a side panel side by side from 1024 px. Below that the side
 * panel follows the main content. `hasActionBar` leaves room for DetailHeader's phone action bar.
 */
export function DetailLayout({
  header,
  aside,
  children,
  hasActionBar = false,
}: {
  header: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  hasActionBar?: boolean;
}) {
  return (
    <div className={cn("flex flex-col gap-6", hasActionBar && "max-md:pb-20")}>
      {header}
      <div className={cn("grid gap-6", aside ? "lg:grid-cols-[minmax(0,1fr)_20rem]" : null)}>
        <div className="flex min-w-0 flex-col gap-6">{children}</div>
        {aside ? (
          <aside aria-label="Details" className="flex min-w-0 flex-col gap-6">
            {aside}
          </aside>
        ) : null}
      </div>
    </div>
  );
}
