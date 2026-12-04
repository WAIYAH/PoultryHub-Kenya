import { useEffect, useRef } from "react";
import { useNavigate } from "react-router";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { AdminRole } from "../access";
import { goToFor, GO_TO_TIMEOUT_MS, shortcutFor } from "../shell";

// Keyboard shortcuts (ADM-29): the listener for the whole admin and the "?" help dialog.

function inField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

/** Listens for the admin's shortcuts while the admin is open. */
export function useAdminShortcuts({
  role,
  onPalette,
  onHelp,
}: {
  role: AdminRole;
  onPalette: () => void;
  onHelp: () => void;
}) {
  const navigate = useNavigate();
  const awaitingGo = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // The latest callbacks, so the listener is added once rather than on every render.
  const handlers = useRef({ onPalette, onHelp, role });
  useEffect(() => {
    handlers.current = { onPalette, onHelp, role };
  });

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat) return;
      const { onPalette: palette, onHelp: help, role: current } = handlers.current;
      const action = shortcutFor(
        {
          key: event.key,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          altKey: event.altKey,
          inField: inField(event.target),
        },
        awaitingGo.current,
        current,
      );
      awaitingGo.current = false;
      clearTimeout(timer.current);
      if (!action) return;
      event.preventDefault();
      if (action.type === "palette") palette();
      else if (action.type === "help") help();
      else if (action.type === "go") void navigate(action.href);
      else {
        awaitingGo.current = true;
        timer.current = setTimeout(() => (awaitingGo.current = false), GO_TO_TIMEOUT_MS);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      clearTimeout(timer.current);
    };
  }, [navigate]);
}

function Keys({ keys }: { keys: readonly string[] }) {
  return (
    <span className="flex shrink-0 items-center gap-1">
      {keys.map((key, index) => (
        <span key={key} className="flex items-center gap-1">
          {index > 0 ? <span className="text-xs text-ink-600">then</span> : null}
          <kbd className="inline-grid min-w-7 place-items-center rounded-md border border-line bg-cream-50 px-1.5 py-0.5 font-sans text-xs font-semibold text-ink-900 shadow-xs">
            {key}
          </kbd>
        </span>
      ))}
    </span>
  );
}

export function KeyboardShortcutsDialog({
  open,
  onOpenChange,
  role,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: AdminRole;
}) {
  const rows: { label: string; keys: readonly string[] }[] = [
    { label: "Search and commands", keys: ["Ctrl K"] },
    { label: "Search and commands", keys: ["/"] },
    { label: "Show these shortcuts", keys: ["?"] },
    ...goToFor(role).map((target) => ({
      label: `Go to ${target.label.toLowerCase()}`,
      keys: ["G", target.key.toUpperCase()],
    })),
  ];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>
            They work anywhere in the admin except while typing in a field. On a Mac, use ⌘ for
            Ctrl.
          </DialogDescription>
        </DialogHeader>
        <dl className="flex flex-col divide-y divide-line">
          {rows.map((row) => (
            <div key={row.keys.join("+")} className="flex items-center justify-between gap-4 py-2">
              <dt className="text-sm text-ink-900">{row.label}</dt>
              <dd>
                <Keys keys={row.keys} />
              </dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}
