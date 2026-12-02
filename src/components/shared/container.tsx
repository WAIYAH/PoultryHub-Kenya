import type { ComponentProps } from "react";

import { cn, withDefaults } from "@/lib/utils";

/** Page-width wrapper: 1200 px max, 16 px gutter on phones (DESIGN_SYSTEM.md §5). */
export function Container({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "mx-auto w-full px-4 sm:px-6 lg:px-8",
        withDefaults("max-w-[1200px]", className),
      )}
      {...props}
    />
  );
}
