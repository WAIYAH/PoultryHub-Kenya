import { extendTailwindMerge } from "tailwind-merge";

// Development-only safety net for ADR-019, loaded by cn() under `import.meta.env.DEV` and never
// shipped. tailwind-merge (a dev dependency) spots class lists that contain two utilities for the
// same property: clsx keeps both and the stylesheet order, not the caller, would decide.

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      // Our type-scale and shadow tokens, so "text-h2 text-ink-900" isn't read as two colours.
      "font-size": [{ text: ["display", "h1", "h2", "h3", "lead", "eyebrow"] }],
      shadow: [{ shadow: ["xs", "card", "raised", "overlay"] }],
    },
  },
});

const reported = new Set<string>();

export function reportClassConflicts(classes: string): void {
  if (reported.has(classes)) return;
  const kept = new Set(twMerge(classes).split(" "));
  const overridden = classes.split(/\s+/).filter((utility) => utility && !kept.has(utility));
  if (overridden.length === 0) return;
  reported.add(classes);
  console.warn(
    `[cn] conflicting classes (ADR-019): "${overridden.join(" ")}" would be overridden in "${classes}". ` +
      "Use withDefaults() for overridable defaults, or make the states mutually exclusive.",
  );
}
