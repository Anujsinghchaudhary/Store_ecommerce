import { Star } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface RatingStarsProps {
  value: number;
  /** 1 = small (12px), 2 = medium (14px), 3 = large (16px). Default 1. */
  size?: 1 | 2 | 3;
  className?: string;
}

const SIZE_PX: Record<NonNullable<RatingStarsProps["size"]>, string> = {
  1: "w-3 h-3",
  2: "w-3.5 h-3.5",
  3: "w-4 h-4",
};

/**
 * Five star renderer. Supports half-star granularity (clamps to nearest 0.5).
 * Pure presentational — uses CSS clip-path for the half-star, so no SVG fiddling.
 */
export default function RatingStars({ value, size = 1, className }: RatingStarsProps) {
  const clamped = Math.max(0, Math.min(5, Math.round(value * 2) / 2));
  const sizeCls = SIZE_PX[size];

  return (
    <div className={cn("inline-flex items-center gap-0.5", className)} aria-label={`Rated ${clamped} out of 5`}>
      {[0, 1, 2, 3, 4].map((i) => {
        const filled = clamped >= i + 1;
        const half = !filled && clamped >= i + 0.5;
        return (
          <span key={i} className="relative inline-block">
            {/* Empty base star */}
            <Star className={cn(sizeCls, "text-text-muted/40")} aria-hidden="true" />
            {/* Filled overlay */}
            {(filled || half) && (
              <Star
                className={cn(
                  sizeCls,
                  "absolute inset-0 fill-yellow-500 text-yellow-500"
                )}
                aria-hidden="true"
                style={half ? { clipPath: "inset(0 50% 0 0)" } : undefined}
              />
            )}
          </span>
        );
      })}
    </div>
  );
}
