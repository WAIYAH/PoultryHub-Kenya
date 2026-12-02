import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

const tones = {
  light: "bg-forest-100 text-forest-800",
  dark: "bg-gold-400 text-ink-900",
  /** On coloured or photographic panels, such as the eggs promotion. */
  white: "bg-white text-earth-700",
};

/** Small pill label above section titles, as in the reference design (DESIGN_SYSTEM.md §9.2). */
export function Eyebrow({
  tone = "light",
  className,
  ...props
}: ComponentProps<"p"> & { tone?: keyof typeof tones }) {
  return (
    <p
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-eyebrow",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
