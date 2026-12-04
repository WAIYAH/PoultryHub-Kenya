import { useCallback, useSyncExternalStore } from "react";

/** Tailwind's `md` breakpoint: below it, admin tables become cards (DESIGN_SYSTEM.md §9.6). */
export const DESKTOP_QUERY = "(min-width: 48rem)";

/**
 * Whether a media query matches, following changes. Used where phone and desktop layouts differ
 * in structure (cards vs a table, a filter sheet vs inline filters), so only one copy of the
 * controls exists. Admin pages render in the browser only, so there's no server value to match.
 * Without `matchMedia` (jsdom) it reports `fallback`.
 */
export function useMediaQuery(query: string, fallback = true): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (typeof window.matchMedia !== "function") return () => undefined;
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );
  const getSnapshot = () =>
    typeof window.matchMedia === "function" ? window.matchMedia(query).matches : fallback;
  return useSyncExternalStore(subscribe, getSnapshot, () => fallback);
}

/** True from 768 px up. */
export function useIsDesktop(): boolean {
  return useMediaQuery(DESKTOP_QUERY);
}
