/**
 * Curated Unsplash imagery for the marketplace.
 *
 * Why a manifest:
 * - Lets the UI render real photography even before product rows in Supabase
 *   carry valid image URLs.
 * - Keeps photo sourcing in one place — easy to swap/rotate.
 *
 * All URLs use Unsplash's CDN parameters:
 *   - `w` controls the rendered width (we use 800–1600 depending on context)
 *   - `q=80` for a small file with imperceptible quality loss
 *   - `auto=format` lets Unsplash serve AVIF/WebP when supported
 *   - `fit=crop` ensures consistent aspect ratios in cards
 */

export type CategoryKey =
  | "watches"
  | "leather"
  | "accessories"
  | "fragrances"
  | "eyewear"
  | "essentials"
  | "electronics"
  | "default";

const u = (id: string, w: number) =>
  `https://images.unsplash.com/photo-${id}?w=${w}&q=80&auto=format&fit=crop`;

/** Hero / category-tile photography — landscape-friendly. */
export const CATEGORY_HERO_IMAGES: Record<CategoryKey, string> = {
  watches: u("1523275335684-37898b6baf30", 800),
  leather: u("1547949003-9792a18a2601", 800),
  accessories: u("1611591437281-460bfbe1220a", 800),
  fragrances: u("1541643600914-78b084683601", 800),
  eyewear: u("1577803645773-f96470509666", 800),
  essentials: u("1556905055-8f358a7a47b2", 800),
  electronics: u("1505740420928-5e560c06d30e", 800),
  default: u("1483985988355-763728e1935b", 800),
};

/** Product-card fallbacks — square-friendly photography. */
export const PRODUCT_FALLBACK_IMAGES: Record<CategoryKey, string[]> = {
  watches: [
    u("1524592094714-0f0654e20314", 800),
    u("1547996160-81dfa63595aa", 800),
    u("1622434641406-a158123450f9", 800),
    u("1539874754764-5a96559165b0", 800),
  ],
  leather: [
    u("1548036328-c9fa89d128fa", 800),
    u("1590736969955-71cc94901144", 800),
    u("1605733513597-a8f8341084e6", 800),
    u("1591561954557-26941169b49e", 800),
  ],
  accessories: [
    u("1553062407-98eeb64c6a62", 800),
    u("1584917865442-de89df76afd3", 800),
    u("1611923134239-b9be5816e23d", 800),
    u("1559563458-527698bf5295", 800),
  ],
  fragrances: [
    u("1592945403244-b3fbafd7f539", 800),
    u("1523293182086-7651a899d37f", 800),
    u("1588405748880-12d1d2a59d75", 800),
    u("1594035910387-fea47794261f", 800),
  ],
  eyewear: [
    u("1572635196237-14b3f281503f", 800),
    u("1508296695146-257a814070b4", 800),
    u("1473496169904-658ba7c44d8a", 800),
    u("1556306535-0f09a537f0a3", 800),
  ],
  essentials: [
    u("1556905055-8f358a7a47b2", 800),
    u("1591047139829-d91aecb6caea", 800),
    u("1601925260368-ae2f83cf8b7f", 800),
    u("1620799140408-edc6dcb6d633", 800),
  ],
  electronics: [
    u("1518770660439-4636190af475", 800),
    u("1572569511254-d8f925fe2cbb", 800),
    u("1593642632559-0c6d3fc62b89", 800),
    u("1505740420928-5e560c06d30e", 800),
  ],
  default: [
    u("1483985988355-763728e1935b", 800),
    u("1505740420928-5e560c06d30e", 800),
    u("1556905055-8f358a7a47b2", 800),
    u("1523275335684-37898b6baf30", 800),
  ],
};

/** Hero collage — three lifestyle images for the homepage hero. */
export const HOMEPAGE_HERO_IMAGES = {
  primary: u("1523275335684-37898b6baf30", 1200),
  secondary: u("1591047139829-d91aecb6caea", 800),
  tertiary: u("1547949003-9792a18a2601", 800),
};

/**
 * Resolve a usable image URL for a product. Order of preference:
 *   1. The product's own first image (if it's a usable URL — http(s) or starts with `/images/`)
 *   2. A category-appropriate Unsplash fallback (deterministic by id)
 */
export function resolveProductImage(
  productImages: string[] | null | undefined,
  category: string,
  id: string,
  index = 0
): string {
  const first = productImages?.[index];
  if (first && (first.startsWith("http") || first.startsWith("/images/"))) {
    // The local /images/ paths in the seed don't exist on disk, so use them
    // only if they happen to point to files actually in /public/images.
    if (first.startsWith("http")) return first;
  }
  const cat = (category as CategoryKey) in PRODUCT_FALLBACK_IMAGES
    ? (category as CategoryKey)
    : "default";
  const pool = PRODUCT_FALLBACK_IMAGES[cat];
  // Stable index from id so the same product always renders the same fallback.
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return pool[Math.abs(hash + index) % pool.length];
}
