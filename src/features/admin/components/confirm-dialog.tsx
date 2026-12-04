import { useId, useState, type ReactNode } from "react";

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
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/lib/errors";

// Confirmation before a consequential action (DESIGN_SYSTEM.md §9.6 ReasonDialog). With
// `reason`, the person must say why: voids, refunds, discounts and stock write-offs record it in
// the audit log (NFR-SEC-7). The dialog stays open while the action runs and shows its error if
// it fails, so nothing is lost by a dropped connection.

export interface ReasonOptions {
  label: string;
  hint?: string;
  /** At least this many characters (trimmed). Defaults to 5. */
  minLength?: number;
  maxLength?: number;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive = false,
  reason,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  reason?: ReasonOptions;
  /** Resolves when done (the dialog closes) or rejects (its message is shown). */
  onConfirm: (reason: string) => Promise<void>;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const reasonId = useId();
  const hintId = useId();
  const errorId = useId();

  const minLength = reason?.minLength ?? 5;
  const reasonError =
    reason && text.trim().length < minLength
      ? `Give a reason of at least ${minLength} characters.`
      : null;

  function change(next: boolean) {
    if (busy) return; // keep the dialog while the action runs
    if (!next) {
      setText("");
      setError(null);
      setTouched(false);
    }
    onOpenChange(next);
  }

  async function submit() {
    setTouched(true);
    if (reasonError) return;
    setBusy(true);
    setError(null);
    try {
      await onConfirm(text.trim());
      setBusy(false);
      change(false);
    } catch (caught) {
      setBusy(false);
      setError(errorMessage(caught));
    }
  }

  const showReasonError = touched && reasonError;
  const describedBy = [reason?.hint ? hintId : null, showReasonError ? errorId : null]
    .filter(Boolean)
    .join(" ");

  return (
    <AlertDialog open={open} onOpenChange={change}>
      <AlertDialogContent>
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription>{description}</AlertDialogDescription>
          </AlertDialogHeader>
          {reason ? (
            <div className="flex flex-col gap-1.5">
              <label htmlFor={reasonId} className="text-sm font-medium text-ink-900">
                {reason.label}
              </label>
              {reason.hint ? (
                <p id={hintId} className="text-sm text-ink-600">
                  {reason.hint}
                </p>
              ) : null}
              <Textarea
                id={reasonId}
                value={text}
                onChange={(event) => setText(event.target.value)}
                maxLength={reason.maxLength ?? 500}
                aria-required="true"
                aria-invalid={showReasonError ? true : undefined}
                aria-describedby={describedBy || undefined}
                className="min-h-20 bg-white"
              />
              {showReasonError ? (
                <p id={errorId} className="text-sm text-danger">
                  {reasonError}
                </p>
              ) : null}
            </div>
          ) : null}
          {error ? (
            <p role="alert" className="rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">
              {error}
            </p>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <Button type="submit" variant={destructive ? "destructive" : "default"} loading={busy}>
              {confirmLabel}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
