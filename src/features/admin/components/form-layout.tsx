import { useEffect, useId, type ReactNode } from "react";
import { useBlocker } from "react-router";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

// The form template (DESIGN_SYSTEM.md §9.6): sections with a heading and help text, a save bar
// that sticks to the bottom and says whether anything is unsaved, and a guard that asks before
// leaving a form with unsaved changes.

/** A group of fields: heading and help on the left from 1024 px, fields on the right. */
export function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="grid gap-4 rounded-lg bg-white p-4 shadow-card sm:p-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-8"
    >
      <div className="flex flex-col gap-1">
        <h2 id={headingId} className="text-base font-bold text-ink-900">
          {title}
        </h2>
        {description ? <p className="text-sm text-ink-600">{description}</p> : null}
      </div>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </section>
  );
}

/**
 * Sticks to the bottom of the screen inside the form. The submit button belongs to the form, so
 * Enter in a field saves too. Saving is disabled until something changes.
 */
export function SaveBar({
  dirty,
  saving = false,
  onDiscard,
  submitLabel = "Save changes",
}: {
  dirty: boolean;
  saving?: boolean;
  onDiscard: () => void;
  submitLabel?: string;
}) {
  return (
    <div className="sticky bottom-0 z-20 -mx-4 flex flex-wrap items-center justify-end gap-3 border-t border-line bg-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
      <p aria-live="polite" className="mr-auto text-sm text-ink-600">
        {saving ? "Saving…" : dirty ? "Unsaved changes" : "All changes saved"}
      </p>
      <Button type="button" variant="ghost" onClick={onDiscard} disabled={!dirty || saving}>
        Discard
      </Button>
      <Button type="submit" loading={saving} disabled={!dirty}>
        {submitLabel}
      </Button>
    </div>
  );
}

/**
 * Asks before leaving a page whose form has unsaved changes: inside the app (a link, Back) with
 * a dialog, and when closing or reloading the tab with the browser's own prompt.
 */
export function UnsavedChangesGuard({ when }: { when: boolean }) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      when && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!when) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [when]);

  return (
    <AlertDialog
      open={blocker.state === "blocked"}
      onOpenChange={(open) => {
        if (!open && blocker.state === "blocked") blocker.reset();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Leave without saving?</AlertDialogTitle>
          <AlertDialogDescription>
            Your changes on this page haven't been saved. If you leave now, they'll be lost.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Stay on this page</AlertDialogCancel>
          <Button
            variant="destructive"
            onClick={() => {
              if (blocker.state === "blocked") blocker.proceed();
            }}
          >
            Leave without saving
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
