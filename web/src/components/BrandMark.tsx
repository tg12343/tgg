import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/cn";

/** Text-only wordmark — no generated image logo */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "font-display text-[1.05rem] font-bold tracking-[-0.02em] text-ink sm:text-[1.15rem] md:text-[1.2rem]",
        className,
      )}
    >
      {BRAND.short}
      <span className="text-accent"> Protection</span>
    </span>
  );
}
