import { createServerSupabaseClient } from "@/lib/supabase/server";
import ShopPageClient from "./ShopPageClient";
import type { Product } from "@/lib/types";
import { sanitizeIlike } from "@/lib/sanitize-search";

export const metadata = {
  title: "Shop | Grablt",
  description:
    "Explore our curated collection of luxury goods. From timepieces to leather goods, discover pieces crafted with precision.",
};

// Project only the columns ProductCard / ShopPageClient need. Excludes the
// large `description` and `metadata` blobs that aren't rendered on cards.
const SHOP_COLUMNS =
  "id,name,slug,category,price,compare_at_price,stock_quantity,images,tags,variants,is_active,created_at,updated_at";

const PAGE_SIZE = 24;
const MAX_PAGE = 200;

/**
 * Price-band query params come as `min` / `max` rupees (whole numbers). We
 * cap them at sensible bounds so a malformed URL can't trigger a giant
 * range scan, and we only apply the filter when the bound is a finite number.
 */
function parsePriceBound(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.min(n, 10_000_000);
}

interface ShopSearchParams {
  category?: string;
  sort?: string;
  search?: string;
  min?: string;
  max?: string;
  page?: string;
}

export default async function ShopPage({
  searchParams,
}: {
  searchParams: ShopSearchParams;
}) {
  const supabase = createServerSupabaseClient();

  const page = Math.max(
    1,
    Math.min(MAX_PAGE, Number(searchParams.page) || 1)
  );
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let query = supabase
    .from("products")
    .select(SHOP_COLUMNS, { count: "exact" })
    .eq("is_active", true);

  if (searchParams.category) {
    query = query.eq("category", searchParams.category);
  }

  const search = sanitizeIlike(searchParams.search);
  if (search) {
    query = query.ilike("name", `%${search}%`);
  }

  const minPrice = parsePriceBound(searchParams.min);
  const maxPrice = parsePriceBound(searchParams.max);
  if (minPrice !== null) query = query.gte("price", minPrice);
  if (maxPrice !== null) query = query.lte("price", maxPrice);

  switch (searchParams.sort) {
    case "price-asc":
      query = query.order("price", { ascending: true });
      break;
    case "price-desc":
      query = query.order("price", { ascending: false });
      break;
    case "newest":
    default:
      query = query.order("created_at", { ascending: false });
      break;
  }

  query = query.range(from, to);

  const { data: products, count } = await query;

  return (
    <ShopPageClient
      products={(products as Product[]) || []}
      total={count ?? 0}
      page={page}
      pageSize={PAGE_SIZE}
    />
  );
}
