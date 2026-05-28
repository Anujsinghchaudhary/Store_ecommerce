import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface CategoryTileProps {
  label: string;
  value: string;
  imageUrl: string;
  /** Optional small caption, e.g. "Up to 60% off". */
  caption?: string;
  /** Visual size: `sm` for grid tiles, `lg` for the collections page hero rows. */
  size?: "sm" | "lg";
  className?: string;
}

/**
 * Image-backed category tile. Replaces the emoji tiles. Hover lifts the card
 * with a CSS-only translate, matching the "lean animations" rule from the plan.
 */
export default function CategoryTile({
  label,
  value,
  imageUrl,
  caption,
  size = "sm",
  className,
}: CategoryTileProps) {
  const aspect = size === "lg" ? "aspect-[16/9]" : "aspect-square";
  return (
    <Link
      href={`/shop?category=${encodeURIComponent(value)}`}
      className={cn(
        "group relative block overflow-hidden rounded-xl border border-line bg-surface-50",
        "transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg",
        aspect,
        className
      )}
    >
      <Image
        src={imageUrl}
        alt={label}
        fill
        sizes={size === "lg" ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 16vw, 50vw"}
        className="object-cover transition-transform duration-500 group-hover:scale-105"
      />
      {/* Bottom gradient for legible text */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
      <div className={cn(
        "absolute inset-x-0 bottom-0 p-3 sm:p-4 flex items-end justify-between gap-2",
        size === "lg" && "p-5 sm:p-6"
      )}>
        <div className="text-white">
          <p className={cn(
            "font-semibold leading-tight",
            size === "lg" ? "text-xl sm:text-2xl" : "text-sm sm:text-base"
          )}>
            {label}
          </p>
          {caption && (
            <p className={cn(
              "text-white/80 mt-0.5",
              size === "lg" ? "text-sm" : "text-[11px]"
            )}>
              {caption}
            </p>
          )}
        </div>
        <ArrowRight className={cn(
          "text-white shrink-0 opacity-80 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all duration-300",
          size === "lg" ? "w-6 h-6" : "w-4 h-4"
        )} />
      </div>
    </Link>
  );
}
