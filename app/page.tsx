import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Sparkles } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Metadata } from "next";
import type { Product } from "@/lib/types";
import TrustBar from "@/components/marketplace/TrustBar";
import PromoStrip from "@/components/marketplace/PromoStrip";
import CategoryTile from "@/components/marketplace/CategoryTile";
import ProductCard from "@/components/product/ProductCard";
import {
  CATEGORY_HERO_IMAGES,
  HOMEPAGE_HERO_IMAGES,
} from "@/lib/marketplace/images";

export const metadata: Metadata = {
  title: "Grablt — Curated Watches, Leather, Accessories & More",
  description:
    "Shop curated essentials from Grablt: timepieces, leather goods, eyewear, fragrances and accessories. Free shipping on orders over ₹999.",
};

// Project only the columns ProductCard needs — avoids shipping descriptions and
// metadata blobs to the homepage.
const FEATURED_COLUMNS =
  "id,name,slug,category,price,compare_at_price,stock_quantity,images,tags,variants,is_active,created_at,updated_at";

const HOME_CATEGORIES: Array<{
  label: string;
  value: keyof typeof CATEGORY_HERO_IMAGES;
  caption: string;
}> = [
  { label: "Watches", value: "watches", caption: "Timepieces & smart" },
  { label: "Leather", value: "leather", caption: "Wallets & bags" },
  { label: "Accessories", value: "accessories", caption: "Daily essentials" },
  { label: "Fragrances", value: "fragrances", caption: "Signature scents" },
  { label: "Eyewear", value: "eyewear", caption: "Frames & shades" },
  { label: "Electronics", value: "electronics", caption: "Audio & gadgets" },
];

export default async function HomePage() {
  const supabase = createServerSupabaseClient();

  // Fetch up to 8 active products for the "featured" grid. Newest first by
  // created_at. If the query errors or returns null, fall through with an
  // empty array so the page never throws — the featured section is then
  // omitted via the conditional render below.
  const { data: featured, error: featuredError } = await supabase
    .from("products")
    .select(FEATURED_COLUMNS)
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(8);

  const products: Product[] =
    featuredError || !featured ? [] : (featured as unknown as Product[]);

  return (
    <main className="bg-surface">
      <PromoStrip />

      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section className="container mx-auto px-4 sm:px-6 pt-8 pb-12 lg:pt-14 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 order-2 lg:order-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cta/10 text-cta text-xs font-semibold tracking-wide uppercase mb-5">
              <Sparkles className="w-3.5 h-3.5" />
              New season drops
            </div>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl text-text leading-tight tracking-tight mb-5">
              Pieces you&apos;ll keep,
              <br />
              <span className="text-accent">prices that respect you.</span>
            </h1>
            <p className="font-sans text-text-secondary text-base sm:text-lg max-w-xl leading-relaxed mb-8">
              A curated marketplace of watches, leather goods, accessories,
              fragrances and more. Quality you can feel. Delivery you can trust.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 px-7 py-3.5 bg-text text-surface font-sans font-semibold text-sm uppercase tracking-widest hover:bg-text/90 transition-colors rounded-md"
              >
                Browse Shop
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/collections"
                className="inline-flex items-center gap-2 px-7 py-3.5 border border-line text-text font-sans font-semibold text-sm uppercase tracking-widest hover:border-text transition-colors rounded-md"
              >
                View Collections
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2 grid grid-cols-2 gap-3 sm:gap-4">
            <div className="relative aspect-[3/4] col-span-2 sm:col-span-1 sm:row-span-2 rounded-xl overflow-hidden border border-line">
              <Image
                src={HOMEPAGE_HERO_IMAGES.primary}
                alt="Featured collection"
                fill
                priority
                sizes="(min-width: 1024px) 30vw, (min-width: 640px) 50vw, 100vw"
                className="object-cover"
              />
            </div>
            <div className="relative aspect-square rounded-xl overflow-hidden border border-line">
              <Image
                src={HOMEPAGE_HERO_IMAGES.secondary}
                alt="Lifestyle"
                fill
                sizes="(min-width: 1024px) 15vw, 25vw"
                className="object-cover"
              />
            </div>
            <div className="relative aspect-square rounded-xl overflow-hidden border border-line">
              <Image
                src={HOMEPAGE_HERO_IMAGES.tertiary}
                alt="Lifestyle"
                fill
                sizes="(min-width: 1024px) 15vw, 25vw"
                className="object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <TrustBar />

      {/* ── Shop by Category ─────────────────────────────────────────── */}
      <section className="container mx-auto px-4 sm:px-6 py-12 lg:py-20">
        <div className="flex items-end justify-between mb-8">
          <div>
            <h2 className="font-serif text-3xl sm:text-4xl text-text tracking-tight">
              Shop by Category
            </h2>
            <p className="font-sans text-text-secondary text-sm mt-2">
              Hand-picked for the way you live.
            </p>
          </div>
          <Link
            href="/collections"
            className="hidden sm:inline-flex items-center gap-1.5 text-text-secondary hover:text-text font-sans text-sm transition-colors"
          >
            All collections
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {HOME_CATEGORIES.map((c) => (
            <CategoryTile
              key={c.value}
              label={c.label}
              value={c.value}
              imageUrl={CATEGORY_HERO_IMAGES[c.value]}
              caption={c.caption}
            />
          ))}
        </div>
      </section>

      {/* ── Featured products ────────────────────────────────────────── */}
      {products.length > 0 && (
        <section className="container mx-auto px-4 sm:px-6 py-12 lg:py-20 border-t border-line">
          <div className="flex items-end justify-between mb-8">
            <div>
              <h2 className="font-serif text-3xl sm:text-4xl text-text tracking-tight">
                Featured This Week
              </h2>
              <p className="font-sans text-text-secondary text-sm mt-2">
                Our editors&apos; current picks.
              </p>
            </div>
            <Link
              href="/shop"
              className="hidden sm:inline-flex items-center gap-1.5 text-text-secondary hover:text-text font-sans text-sm transition-colors"
            >
              Shop all
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-6">
            {products.map((p, i) => (
              <ProductCard key={p.id} product={p} priority={i < 4} />
            ))}
          </div>

          {/* Mobile-only "shop all" footer link */}
          <div className="sm:hidden mt-8 text-center">
            <Link
              href="/shop"
              className="inline-flex items-center gap-1.5 text-text font-sans text-sm border-b border-text pb-1"
            >
              Shop all
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      )}

      {/* ── Closing band ─────────────────────────────────────────────── */}
      <section className="bg-surface-50 border-t border-line">
        <div className="container mx-auto px-4 sm:px-6 py-16 lg:py-20 text-center">
          <h2 className="font-serif text-3xl sm:text-4xl text-text tracking-tight mb-4">
            Built for the long haul.
          </h2>
          <p className="font-sans text-text-secondary text-base max-w-xl mx-auto leading-relaxed mb-8">
            Every product is vetted for quality and backed by a 30-day return
            policy. Shop confidently.
          </p>
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 px-7 py-3.5 bg-cta text-white font-sans font-semibold text-sm uppercase tracking-widest hover:bg-cta-dark transition-colors rounded-md"
          >
            Start Shopping
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
