import { clsx, type ClassValue } from "clsx";

// Class names are joined, not merged (ADR-019): components never emit two utilities that set the
// same property, so no tailwind-merge (~9 KB gzip on every page) is needed. Overridable defaults go
// through `withDefaults()`, and states use either/or classes. In development, `cn()` reports any
// call that still contains conflicting utilities, so a regression shows up in the console.

let reportConflicts: ((classes: string) => void) | undefined;
// Class lists from renders that happen before the checker has loaded (the first paint).
const unchecked: string[] = [];
if (import.meta.env.DEV && typeof window !== "undefined") {
  void import("./class-conflicts").then((module) => {
    reportConflicts = module.reportClassConflicts;
    unchecked.splice(0).forEach(reportConflicts);
  });
}

export function cn(...inputs: ClassValue[]) {
  const classes = clsx(inputs);
  if (import.meta.env.DEV && typeof window !== "undefined") {
    if (reportConflicts) reportConflicts(classes);
    else unchecked.push(classes);
  }
  return classes;
}

// Property families that components give overridable defaults for. `size-*` sets both width and
// height, so it competes with either.
const FAMILIES: [family: string, pattern: RegExp][] = [
  ["rounded", /^rounded(-(none|xs|sm|md|lg|xl|2xl|3xl|4xl|full|\[.+\]))?$/],
  ["max-w", /^max-w-/],
  ["min-h", /^min-h-/],
  ["size", /^size-/],
  ["w", /^w-/],
  ["h", /^h-/],
  ["py", /^p[ytb]?-/],
];

const COMPETES: Record<string, string[]> = {
  size: ["size", "w", "h"],
  w: ["w", "size"],
  h: ["h", "size"],
};

function familyOf(utility: string): string | undefined {
  return FAMILIES.find(([, pattern]) => pattern.test(utility))?.[0];
}

/** "sm:hover:py-4" → ["sm:hover:", "py-4"] */
function splitVariant(token: string): [string, string] {
  const index = token.lastIndexOf(":");
  return index < 0 ? ["", token] : [token.slice(0, index + 1), token.slice(index + 1)];
}

/**
 * Joins a component's default utilities with the caller's `className`, dropping each default the
 * caller already sets for the same property family at the same variant. `withDefaults("rounded-md",
 * "rounded-lg")` gives `"rounded-lg"`; `withDefaults("py-14 sm:py-20", "py-10")` gives
 * `"sm:py-20 py-10"`. Only the families in FAMILIES are recognised; anything else is kept.
 */
export function withDefaults(defaults: string, className?: string): string {
  if (!className) return defaults;
  const set = new Set<string>();
  for (const token of className.split(/\s+/)) {
    const [variant, utility] = splitVariant(token);
    const family = familyOf(utility);
    if (family) set.add(variant + family);
  }
  const kept = defaults.split(/\s+/).filter((token) => {
    const [variant, utility] = splitVariant(token);
    const family = familyOf(utility);
    if (!family) return true;
    return !(COMPETES[family] ?? [family]).some((rival) => set.has(variant + rival));
  });
  return clsx(kept, className);
}
