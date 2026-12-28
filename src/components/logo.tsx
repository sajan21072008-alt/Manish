import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-2 sm:gap-2.5", className)}>
      <span className="grid size-8 shrink-0 place-items-center rounded-xl border border-border bg-brand-gradient shadow-glow sm:size-9">
        <img
          src="/brand/aestholic-mark.png"
          alt=""
          aria-hidden="true"
          width={24}
          height={24}
          className="size-6 object-contain sm:size-[26px]"
        />
      </span>
      <img
        src="/brand/aestholic-wordmark.png"
        alt="aestholic"
        width={95}
        height={21}
        className="h-[19px] w-auto shrink-0 object-contain dark:invert sm:h-[22px]"
      />
    </span>
  );
}
