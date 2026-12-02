import { cn, withDefaults } from "@/lib/utils";

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse bg-accent", withDefaults("rounded-md", className))}
      {...props}
    />
  );
}

export { Skeleton };
