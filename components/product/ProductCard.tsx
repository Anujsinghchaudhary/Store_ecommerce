"use client";

import Image from "next/image";
import Link from "next/link";
import { ShoppingBag, Zap } from "lucide-react";
import type { Product, ProductListItem } from "@/lib/types";
import { formatPrice } from "@/lib/utils/format";
import { useCartStore } from "@/lib/store/cart";
import { toast } from "sonner";
import { cn } from "@/lib/utils/cn";
import RatingStars from "@/components/ui/RatingStars";
import {
  ratingFor,
  reviewCountFor,
  soldCountFor,
  formatCount,
  urgencyLabelFor,
} from "@/lib/marketplace/mock-meta";
import { resolveProductImage } from "@/lib/marketplace/images";

/**
 * Marketplace product card. Replaces the previous luxury 3D-tilt card.
 *
 * Design notes:
 *  - Uses CSS hover lift (cheap, no JS measuring required).
 *  - Image swap on hover uses opacity, not motion.
 *  - Discount/rating/sold-count are foregrounded — that's what marketplace
 *    shoppers scan for.
 */
interface ProductCardProps {
  product: Product | ProductListItem;
  priority?: boolean;
  /** Compact density for crowded contexts (carousels, sidebars). */
  compact?: boolean;
}

export default function ProductCard({ product, priority = false, compact = false }: ProductCardProps) {
  const { addItem } = useCartStore();

  const isSale = !!product.compare_at_price && product.compare_at_price > product.price;
  const discount = isSale
    ? Math.round(((product.compare_at_price! - product.price) / product.compare_at_price!) * 100)
    : 0;

  const rating = ratingFor(product.id);
  const reviews = reviewCountFor(product.id);
  const sold = soldCountFor(product.id);
  const urgency = urgencyLabelFor(product.id);

  const primary = resolveProductImage(product.images, product.category, product.id, 0);
  const secondary = resolveProductImage(product.images, product.category, product.id, 1);
  const hasSwap = primary !== secondary;

  function handleQuickAdd(e: React.MouseEvent) {
    e.preventDefault();
    // Cast: ProductListItem doesn't carry variants, but addItem only requires
    // the fields it stores in the cart snapshot.
    const full = product as Product;
    addItem(full, 1, full.variants?.[0]);
    toast.success("Added to cart", {
      description: product.name,
      icon: <ShoppingBag className="w-4 h-4" />,
    });
  }

  return (
    <Link
      href={`/product/${product.slug}`}
      className={cn(
        "group flex flex-col gap-2 w-full rounded-xl border border-line bg-surface overflow-hidden",
        "transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:border-cta/30"
      )}
    >
      {/* Image */}
      <div className={cn(
        "relative w-full overflow-hidden bg-surface-100",
        compact ? "aspect-square" : "aspect-square"
      )}>
        {/* Discount badge */}
        {isSale && discount > 0 && (
          <div className="absolute top-2 left-2 z-10">
            <div className="bg-cta text-white text-[11px] font-bold px-2 py-1 rounded shadow-md flex items-center gap-1">
              <Zap className="w-3 h-3 fill-current" />
              {discount}% OFF
            </div>
          </div>
        )}
        {/* New tag */}
        {!isSale && (product as Product).tags?.includes?.("new") && (
          <div className="absolute top-2 left-2 z-10">
            <div className="bg-text text-surface text-[11px] font-bold px-2 py-1 rounded shadow-md">
              NEW
            </div>
          </div>
        )}

        {/* Primary image */}
        <Image
          src={primary}
          alt={product.name}
          fill
          priority={priority}
          sizes="(min-width: 1280px) 20vw, (min-width: 768px) 25vw, 50vw"
          className={cn(
            "object-cover transition-opacity duration-500",
            hasSwap && "group-hover:opacity-0"
          )}
        />

        {/* Hover image */}
        {hasSwap && (
          <Image
            src={secondary}
            alt=""
            fill
            sizes="(min-width: 1280px) 20vw, (min-width: 768px) 25vw, 50vw"
            className="object-cover absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
          />
        )}

        {/* Quick add — slides up on hover, CSS only */}
        <div className="absolute inset-x-0 bottom-0 p-2 translate-y-full group-hover:translate-y-0 opacity-0 group-hover:opacity-100 transition-all duration-300 z-10">
          <button
            onClick={handleQuickAdd}
            className="w-full py-2 bg-text text-surface text-xs font-bold uppercase tracking-wide hover:bg-cta hover:text-white transition-colors rounded-md flex items-center justify-center gap-1.5 shadow-lg"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Quick Add
          </button>
        </div>
      </div>

      {/* Body */}
      <div className={cn("flex flex-col gap-1 px-3 pb-3", compact ? "pt-1" : "pt-2")}>
        <p className="text-text-muted text-[10px] uppercase tracking-wider truncate">
          {product.category}
        </p>
        <h3 className={cn(
          "font-medium text-text leading-snug line-clamp-2",
          compact ? "text-xs min-h-[2rem]" : "text-sm min-h-[2.5rem]"
        )}>
          {product.name}
        </h3>

        {/* Rating */}
        <div className="flex items-center gap-1.5 mt-0.5">
          <div className="flex items-center gap-1 px-1.5 py-0.5 bg-green-600 text-white text-[11px] font-bold rounded">
            {rating.toFixed(1)}
            <RatingStars value={1} size={1} className="[&_svg]:w-2.5 [&_svg]:h-2.5" />
          </div>
          <span className="text-text-muted text-[11px]">({formatCount(reviews)})</span>
          <span className="hidden sm:inline text-text-muted text-[11px]">·</span>
          <span className="hidden sm:inline text-text-muted text-[11px]">{formatCount(sold)} sold</span>
        </div>

        {/* Price */}
        <div className="flex items-baseline gap-2 mt-1 flex-wrap">
          <span className={cn("font-bold text-text", compact ? "text-sm" : "text-base")}>
            {formatPrice(product.price)}
          </span>
          {isSale && (
            <>
              <span className="text-text-muted text-xs line-through">
                {formatPrice(product.compare_at_price!)}
              </span>
              <span className="text-cta text-xs font-semibold">{discount}% off</span>
            </>
          )}
        </div>

        {/* Urgency line */}
        {urgency ? (
          <p className="text-cta text-[11px] font-semibold mt-0.5 truncate">{urgency}</p>
        ) : (
          <p className="text-green-600 text-[11px] font-medium mt-0.5">Free Delivery</p>
        )}
      </div>
    </Link>
  );
}
