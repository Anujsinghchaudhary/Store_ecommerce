import Link from "next/link";
import { ArrowRight } from "lucide-react";
import CategoryTile from "@/components/marketplace/CategoryTile";
import FadeIn from "@/components/ui/FadeIn";
import { CATEGORY_HERO_IMAGES } from "@/lib/marketplace/images";

export const metadata = {
  title: "Collections | Grablt",
  description: "Browse our full collections — watches, leather, fragrances, eyewear, accessories and essentials.",
};

const collections = [
  {
    name: "Watches",
    value: "watches",
    caption: "Up to 60% off",
    blurb: "Mechanical, automatic, smart — find a piece for every wrist.",
  },
  {
    name: "Leather",
    value: "leather",
    caption: "From ₹999",
    blurb: "Briefcases, wallets and belts hand-finished to outlast trends.",
  },
  {
    name: "Accessories",
    value: "accessories",
    caption: "Best sellers",
    blurb: "Belts, scarves, pens — small details that make the outfit.",
  },
  {
    name: "Fragrances",
    value: "fragrances",
    caption: "Up to 50% off",
    blurb: "Eaux de parfum, oud, attars and more — scent your story.",
  },
  {
    name: "Eyewear",
    value: "eyewear",
    caption: "New season",
    blurb: "Polarized aviators, classic frames and bold statement shades.",
  },
  {
    name: "Essentials",
    value: "essentials",
    caption: "Everyday picks",
    blurb: "Tees, sweaters, scarves and the little things you always need.",
  },
];

export default function CollectionsPage() {
  return (
    <div className="container mx-auto px-4 sm:px-6 py-10 lg:py-14">
      {/* Header */}
      <FadeIn className="max-w-2xl mb-10">
        <span className="text-xs tracking-widest uppercase text-cta font-bold mb-3 block">
          Curated Universes
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-text mb-4">
          Shop our Collections
        </h1>
        <p className="text-text-secondary text-base sm:text-lg max-w-xl">
          Six worlds of carefully selected products. Pick a category and dive in — every collection
          ships with free delivery and a 30-day return window.
        </p>
      </FadeIn>

      {/* Featured pair (large tiles) */}
      <FadeIn className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 mb-10">
        <CategoryTile
          label={collections[0].name}
          value={collections[0].value}
          caption={collections[0].caption}
          imageUrl={CATEGORY_HERO_IMAGES.watches}
          size="lg"
        />
        <CategoryTile
          label={collections[1].name}
          value={collections[1].value}
          caption={collections[1].caption}
          imageUrl={CATEGORY_HERO_IMAGES.leather}
          size="lg"
        />
      </FadeIn>

      {/* Grid of remaining + descriptions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
        {collections.slice(2).map((c, i) => (
          <FadeIn
            key={c.value}
            delay={i * 80}
            className="group rounded-xl border border-line bg-surface-50 overflow-hidden flex flex-col sm:flex-row"
          >
            <div className="sm:w-1/2 relative">
              <CategoryTile
                label={c.name}
                value={c.value}
                caption={c.caption}
                imageUrl={CATEGORY_HERO_IMAGES[c.value as keyof typeof CATEGORY_HERO_IMAGES] ?? CATEGORY_HERO_IMAGES.default}
                size="lg"
                className="border-0 rounded-none aspect-[16/10] sm:aspect-auto sm:h-full"
              />
            </div>
            <div className="sm:w-1/2 p-5 sm:p-7 flex flex-col justify-center">
              <h2 className="font-serif text-2xl font-bold text-text mb-2">{c.name}</h2>
              <p className="text-text-secondary text-sm mb-5">{c.blurb}</p>
              <Link
                href={`/shop?category=${c.value}`}
                className="inline-flex items-center gap-1.5 self-start text-sm font-bold text-cta hover:text-cta-dark transition-colors"
              >
                Shop {c.name}
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>
          </FadeIn>
        ))}
      </div>
    </div>
  );
}
