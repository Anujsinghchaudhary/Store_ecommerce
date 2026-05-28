"use client";

/**
 * Marketplace-style product detail client.
 *
 * Layout:
 *   ┌──────────────────────────────┬──────────────────┐
 *   │ Image gallery (sticky)       │ Title / rating   │
 *   │  - thumbnails                │ Price / discount │
 *   │  - main image                │ Variants         │
 *   │                              │ Qty + CTAs       │
 *   │                              │ PIN check        │
 *   │                              │ Trust strip      │
 *   ├──────────────────────────────┴──────────────────┤
 *   │ Description / Specs / Shipping accordions       │
 *   │ Related products grid                           │
 *   └──────────────────────────────────────────────────┘
 *
 * Animation budget is intentionally tiny: thumb selection swaps the main
 * image via React key (paint-only), accordions use a CSS grid-rows trick,
 * and `FadeIn` handles the "you may also like" section. No framer-motion.
 */
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShoppingBag,
  Minus,
  Plus,
  ChevronDown,
  ChevronRight,
  Truck,
  PackageCheck,
  ShieldCheck,
  RotateCcw,
  Zap,
  Heart,
  Share2,
  Check,
} from "lucide-react";
import { useCartStore } from "@/lib/store/cart";
import { formatPrice } from "@/lib/utils/format";
import type { Product, ProductVariant } from "@/lib/types";
import { toast } from "sonner";
import { cn } from "@/lib/utils/cn";
import ProductCard from "@/components/product/ProductCard";
import RatingStars from "@/components/ui/RatingStars";
import FadeIn from "@/components/ui/FadeIn";
import {
  ratingFor,
  reviewCountFor,
  soldCountFor,
  formatCount,
  urgencyLabelFor,
} from "@/lib/marketplace/mock-meta";
import { resolveProductImage } from "@/lib/marketplace/images";

interface ProductDetailClientProps {
  product: Product;
  relatedProducts: Product[];
}

export default function ProductDetailClient({
  product,
  relatedProducts,
}: ProductDetailClientProps) {
  // Build a 4-image gallery: prefer real DB images (only http URLs), then
  // pad with deterministic Unsplash fallbacks so the page never feels sparse.
  const gallery = (() => {
    const fromDb = (product.images || []).filter(
      (s) => typeof s === "string" && s.startsWith("http")
    );
    if (fromDb.length >= 2) return fromDb;
    const padCount = 4 - fromDb.length;
    const pad = Array.from({ length: padCount }, (_, i) =>
      resolveProductImage(product.images, product.category, product.id, fromDb.length + i)
    );
    return [...fromDb, ...pad];
  })();

  const [activeImage, setActiveImage] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | undefined>(
    product.variants?.[0]
  );
  const [quantity, setQuantity] = useState(1);
  const [isDescOpen, setIsDescOpen] = useState(true);
  const [isSpecOpen, setIsSpecOpen] = useState(false);
  const [isShippingOpen, setIsShippingOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [pinChecked, setPinChecked] = useState<null | { ok: boolean; eta: string }>(null);

  const { addItem, openCart } = useCartStore();
  const router = useRouter();

  const isSale = !!product.compare_at_price && product.compare_at_price > product.price;
  const discount = isSale
    ? Math.round(((product.compare_at_price! - product.price) / product.compare_at_price!) * 100)
    : 0;

  const rating = ratingFor(product.id);
  const reviews = reviewCountFor(product.id);
  const sold = soldCountFor(product.id);
  const urgency = urgencyLabelFor(product.id);

  const sizes = Array.from(
    new Set((product.variants || []).map((v) => v.size).filter(Boolean) as string[])
  );
  const colors = Array.from(
    new Set((product.variants || []).map((v) => v.color).filter(Boolean) as string[])
  );

  function handleAddToCart() {
    addItem(product, quantity, selectedVariant);
    openCart();
    toast.success("Added to cart", {
      description: `${quantity} × ${product.name}`,
    });
  }

  function handleBuyNow() {
    addItem(product, quantity, selectedVariant);
    router.push("/checkout");
  }

  function handleCheckPin(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{6}$/.test(pin)) {
      toast.error("Enter a valid 6-digit PIN");
      return;
    }
    // Deterministic mock — every 7th PIN is "not deliverable".
    const ok = parseInt(pin, 10) % 7 !== 0;
    setPinChecked({
      ok,
      eta: ok ? "Delivery in 3–5 business days" : "Sorry, not deliverable to this PIN yet",
    });
  }

  return (
    <div className="bg-surface">
      {/* Breadcrumbs */}
      <nav
        aria-label="Breadcrumb"
        className="container mx-auto px-4 sm:px-6 py-3 text-xs text-text-muted flex items-center gap-1 flex-wrap"
      >
        <Link href="/" className="hover:text-text">
          Home
        </Link>
        <ChevronRight className="w-3 h-3 shrink-0" />
        <Link href="/shop" className="hover:text-text">
          Shop
        </Link>
        <ChevronRight className="w-3 h-3 shrink-0" />
        <Link
          href={`/shop?category=${product.category}`}
          className="hover:text-text capitalize"
        >
          {product.category}
        </Link>
        <ChevronRight className="w-3 h-3 shrink-0" />
        <span className="text-text truncate max-w-[160px] sm:max-w-none">{product.name}</span>
      </nav>

      <div className="container mx-auto px-4 sm:px-6 pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10">
          {/* Gallery (sticky on desktop) */}
          <div className="lg:col-span-7 lg:sticky lg:top-32 lg:self-start">
            <div className="flex flex-col-reverse md:flex-row gap-3">
              {/* Thumbnails */}
              {gallery.length > 1 && (
                <div className="flex md:flex-col gap-2 overflow-x-auto md:overflow-visible md:w-20 shrink-0 scrollbar-none">
                  {gallery.map((img, i) => (
                    <button
                      key={i}
                      onClick={() => setActiveImage(i)}
                      aria-label={`View image ${i + 1} of ${gallery.length}`}
                      className={cn(
                        "relative w-20 h-20 rounded-md overflow-hidden bg-surface-100 border-2 shrink-0 transition-all",
                        activeImage === i
                          ? "border-cta"
                          : "border-line hover:border-text-muted opacity-70 hover:opacity-100"
                      )}
                    >
                      <Image src={img} alt="" fill sizes="80px" className="object-cover" />
                    </button>
                  ))}
                </div>
              )}

              {/* Main image */}
              <div className="relative flex-1 aspect-square bg-surface-100 rounded-xl overflow-hidden border border-line">
                <Image
                  key={activeImage}
                  src={gallery[activeImage]}
                  alt={product.name}
                  fill
                  priority
                  sizes="(min-width: 1024px) 50vw, 100vw"
                  className="object-cover animate-fade-in"
                />
                {isSale && discount > 0 && (
                  <span className="absolute top-3 left-3 bg-cta text-white text-xs font-bold px-2 py-1 rounded shadow-md flex items-center gap-1">
                    <Zap className="w-3 h-3 fill-current" />
                    {discount}% OFF
                  </span>
                )}
                <div className="absolute top-3 right-3 flex gap-2">
                  <button
                    type="button"
                    aria-label="Save for later"
                    className="w-9 h-9 rounded-full bg-white/95 backdrop-blur grid place-items-center hover:bg-white transition-colors shadow-md"
                  >
                    <Heart className="w-4 h-4 text-text" />
                  </button>
                  <button
                    type="button"
                    aria-label="Share"
                    className="w-9 h-9 rounded-full bg-white/95 backdrop-blur grid place-items-center hover:bg-white transition-colors shadow-md"
                  >
                    <Share2 className="w-4 h-4 text-text" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Info panel */}
          <div className="lg:col-span-5 flex flex-col">
            <span className="text-[11px] uppercase tracking-wider text-text-muted">
              {product.category}
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-text mt-1 leading-tight">
              {product.name}
            </h1>

            {/* Rating */}
            <div className="flex items-center gap-2.5 mt-3 flex-wrap">
              <span className="inline-flex items-center gap-1 bg-green-600 text-white text-xs font-bold px-2 py-0.5 rounded">
                {rating.toFixed(1)}
                <RatingStars value={1} size={1} className="[&_svg]:w-3 [&_svg]:h-3" />
              </span>
              <Link href="#reviews" className="text-text-secondary text-xs hover:text-cta">
                {formatCount(reviews)} ratings
              </Link>
              <span className="text-text-muted text-xs">·</span>
              <span className="text-text-muted text-xs">{formatCount(sold)} sold</span>
            </div>

            {/* Price */}
            <div className="mt-4 flex items-baseline gap-3 flex-wrap">
              <span className="text-3xl font-bold text-text">{formatPrice(product.price)}</span>
              {isSale && (
                <>
                  <span className="text-text-muted line-through">
                    {formatPrice(product.compare_at_price!)}
                  </span>
                  <span className="text-cta text-sm font-bold">{discount}% off</span>
                </>
              )}
            </div>
            <p className="text-[11px] text-text-muted mt-1">Inclusive of all taxes</p>

            {urgency && (
              <p className="mt-3 text-cta text-sm font-semibold flex items-center gap-1">
                <Zap className="w-4 h-4 fill-current" /> {urgency}
              </p>
            )}

            {/* Color */}
            {colors.length > 0 && (
              <div className="mt-6">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs uppercase tracking-wider font-semibold text-text-secondary">
                    Color
                  </span>
                  <span className="text-xs text-text">{selectedVariant?.color}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {colors.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() =>
                        setSelectedVariant(
                          (product.variants || []).find((v) => v.color === c)
                        )
                      }
                      className={cn(
                        "px-3 py-1.5 rounded-md border text-xs font-medium transition-colors",
                        selectedVariant?.color === c
                          ? "border-cta bg-cta/5 text-cta"
                          : "border-line text-text hover:border-text"
                      )}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Size */}
            {sizes.length > 0 && (
              <div className="mt-5">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs uppercase tracking-wider font-semibold text-text-secondary">
                    Size
                  </span>
                  <button
                    type="button"
                    className="text-xs underline underline-offset-2 text-text-muted hover:text-text"
                  >
                    Size guide
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {sizes.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() =>
                        setSelectedVariant(
                          (product.variants || []).find((v) => v.size === s)
                        )
                      }
                      className={cn(
                        "min-w-[3rem] h-11 px-3 rounded-md border font-medium text-sm transition-colors",
                        selectedVariant?.size === s
                          ? "border-cta bg-cta/5 text-cta"
                          : "border-line text-text hover:border-text"
                      )}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity */}
            <div className="mt-6 flex items-center gap-3 flex-wrap">
              <span className="text-xs uppercase tracking-wider font-semibold text-text-secondary mr-1">
                Qty
              </span>
              <div className="flex items-center border border-line rounded-md overflow-hidden">
                <button
                  type="button"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  aria-label="Decrease quantity"
                  className="p-2.5 text-text-secondary hover:text-text transition-colors"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-10 text-center text-text tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity(quantity + 1)}
                  aria-label="Increase quantity"
                  className="p-2.5 text-text-secondary hover:text-text transition-colors"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              {product.stock_quantity > 0 && product.stock_quantity < 10 && (
                <span className="text-cta text-xs font-semibold">
                  Only {product.stock_quantity} left in stock
                </span>
              )}
              {product.stock_quantity === 0 && (
                <span className="text-text-muted text-xs font-semibold">Out of stock</span>
              )}
            </div>

            {/* CTAs */}
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={product.stock_quantity === 0}
                className="py-3.5 rounded-md font-bold text-sm uppercase tracking-wide bg-text text-surface hover:bg-text/90 transition-colors flex items-center justify-center gap-2 shadow disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ShoppingBag className="w-4 h-4" /> Add to Cart
              </button>
              <button
                type="button"
                onClick={handleBuyNow}
                disabled={product.stock_quantity === 0}
                className="py-3.5 rounded-md font-bold text-sm uppercase tracking-wide bg-cta text-white hover:bg-cta-dark transition-colors flex items-center justify-center gap-2 shadow disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Zap className="w-4 h-4 fill-current" /> Buy Now
              </button>
            </div>

            {/* PIN-code checker */}
            <form
              onSubmit={handleCheckPin}
              className="mt-5 flex items-center gap-2 border border-line rounded-md p-2"
            >
              <Truck className="w-4 h-4 text-text-muted ml-1 shrink-0" />
              <input
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                placeholder="Enter 6-digit PIN code for delivery date"
                aria-label="Delivery PIN code"
                className="flex-1 bg-transparent text-sm text-text placeholder:text-text-muted focus:outline-none"
              />
              <button
                type="submit"
                className="text-cta text-xs font-bold uppercase tracking-wider hover:text-cta-dark px-2"
              >
                Check
              </button>
            </form>
            {pinChecked && (
              <p
                className={cn(
                  "mt-2 text-xs flex items-center gap-1.5",
                  pinChecked.ok ? "text-green-600" : "text-cta"
                )}
              >
                {pinChecked.ok ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Zap className="w-3.5 h-3.5" />
                )}
                {pinChecked.eta}
              </p>
            )}

            {/* Trust strip */}
            <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-line pt-5">
              {[
                { icon: Truck, label: "Free shipping", sub: "Over ₹999" },
                { icon: PackageCheck, label: "COD", sub: "Available" },
                { icon: RotateCcw, label: "Easy returns", sub: "30 days" },
                { icon: ShieldCheck, label: "Authentic", sub: "100% genuine" },
              ].map(({ icon: Icon, label, sub }) => (
                <div key={label} className="flex items-start gap-2">
                  <Icon className="w-4 h-4 text-cta shrink-0 mt-0.5" />
                  <div className="leading-tight">
                    <p className="text-xs font-semibold text-text">{label}</p>
                    <p className="text-[11px] text-text-muted">{sub}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Accordions */}
        <div className="mt-12 max-w-4xl">
          {[
            {
              key: "desc",
              label: "Description",
              isOpen: isDescOpen,
              setOpen: setIsDescOpen,
              content: (
                <p className="text-text-secondary leading-relaxed text-sm whitespace-pre-line">
                  {product.description || "No description available."}
                </p>
              ),
            },
            {
              key: "spec",
              label: "Specifications",
              isOpen: isSpecOpen,
              setOpen: setIsSpecOpen,
              content: (
                <ul className="text-sm divide-y divide-line">
                  <li className="grid grid-cols-3 gap-2 py-2">
                    <span className="text-text-muted col-span-1">Category</span>
                    <span className="col-span-2 capitalize text-text">{product.category}</span>
                  </li>
                  {product.tags?.length > 0 && (
                    <li className="grid grid-cols-3 gap-2 py-2">
                      <span className="text-text-muted col-span-1">Tags</span>
                      <span className="col-span-2 text-text">{product.tags.join(", ")}</span>
                    </li>
                  )}
                  <li className="grid grid-cols-3 gap-2 py-2">
                    <span className="text-text-muted col-span-1">In stock</span>
                    <span className="col-span-2 text-text">{product.stock_quantity} units</span>
                  </li>
                  <li className="grid grid-cols-3 gap-2 py-2">
                    <span className="text-text-muted col-span-1">SKU</span>
                    <span className="col-span-2 text-text font-mono text-xs">
                      {product.id.slice(0, 8).toUpperCase()}
                    </span>
                  </li>
                </ul>
              ),
            },
            {
              key: "ship",
              label: "Shipping & Returns",
              isOpen: isShippingOpen,
              setOpen: setIsShippingOpen,
              content: (
                <div className="text-sm text-text-secondary space-y-2 leading-relaxed">
                  <p>Free standard shipping on orders above ₹999. Delivery in 3–5 business days.</p>
                  <p>Express delivery available at checkout for ₹199.</p>
                  <p>Cash on Delivery available on most pin codes (charges may apply).</p>
                  <p>Returns accepted within 30 days. Items must be unused with tags attached.</p>
                </div>
              ),
            },
          ].map((sec) => (
            <div key={sec.key} className="border-b border-line">
              <button
                type="button"
                onClick={() => sec.setOpen(!sec.isOpen)}
                className="w-full flex items-center justify-between py-4 group"
                aria-expanded={sec.isOpen}
              >
                <span className="text-sm uppercase tracking-wider font-semibold text-text group-hover:text-cta transition-colors">
                  {sec.label}
                </span>
                <ChevronDown
                  className={cn(
                    "w-4 h-4 text-text-muted transition-transform duration-300",
                    sec.isOpen && "rotate-180"
                  )}
                />
              </button>
              {/* CSS-only collapse using grid-rows trick — no JS height measurement. */}
              <div
                className={cn(
                  "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
                  sec.isOpen ? "grid-rows-[1fr] opacity-100 pb-5" : "grid-rows-[0fr] opacity-0"
                )}
              >
                <div className="overflow-hidden">{sec.content}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Related products */}
        {relatedProducts.length > 0 && (
          <FadeIn as="section" className="mt-14">
            <div className="flex items-end justify-between mb-5">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-text">
                You may also like
              </h2>
              <Link
                href={`/shop?category=${product.category}`}
                className="text-sm font-semibold text-cta hover:text-cta-dark"
              >
                View more
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {relatedProducts.slice(0, 4).map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </FadeIn>
        )}
      </div>
    </div>
  );
}
