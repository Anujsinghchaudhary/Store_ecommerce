import { createServerSupabaseClient } from "@/lib/supabase/server";
import AdminProductsClient from "./AdminProductsClient";
import type { ProductListItem } from "@/lib/types";
import { requireAdminPage } from "@/lib/auth/require-admin-page";
import { sanitizeOrFilter } from "@/lib/sanitize-search";

export const metadata = {
  title: "Admin Products | Grablt",
  description: "Manage your store products.",
};

// Always fetch fresh in admin context.
export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

interface SearchParams {
  q?: string;
  category?: string;
  status?: "active" | "inactive" | "all";
  page?: string;
}

// Columns shown in the admin table. Heavy fields (description, metadata, variants)
// are intentionally excluded — they're only loaded when an admin opens the edit modal.
const LIST_COLUMNS =
  "id,name,slug,category,price,compare_at_price,stock_quantity,is_active,images,updated_at";

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdminPage("/admin/products");

  const supabase = createServerSupabaseClient();

  const q = (searchParams.q ?? "").trim();
  const category = (searchParams.category ?? "").trim();
  const status = (searchParams.status || "all") as "active" | "inactive" | "all";
  const page = Math.max(1, Number(searchParams.page) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  // Build query with filters applied server-side.
  let query = supabase
    .from("products")
    .select(LIST_COLUMNS, { count: "exact" })
    .order("updated_at", { ascending: false })
    .range(from, to);

  if (q) {
    // Strip ILIKE wildcards and PostgREST `or`-list separators before
    // interpolating the term — see lib/sanitize-search.ts. Falls back to
    // skipping the filter entirely if the search collapses to empty.
    const safe = sanitizeOrFilter(q);
    if (safe) {
      query = query.or(`name.ilike.%${safe}%,slug.ilike.%${safe}%`);
    }
  }
  if (category) {
    query = query.eq("category", category);
  }
  if (status === "active") {
    query = query.eq("is_active", true);
  } else if (status === "inactive") {
    query = query.eq("is_active", false);
  }

  // Network failures from Supabase (e.g. `TypeError: fetch failed` when the
  // dev machine briefly loses connectivity) bubble up as thrown errors, not
  // `{ error }`. Wrap in try/catch so the page never 500s.
  let products: ProductListItem[] = [];
  let total = 0;
  let listError: string | null = null;

  try {
    const { data, count, error } = await query;
    if (error) {
      listError = error.message;
    } else {
      products = (data as ProductListItem[] | null) ?? [];
      total = count ?? 0;
    }
  } catch (err) {
    listError =
      err instanceof Error
        ? `${err.message} — check your network/Supabase connection.`
        : "Failed to fetch products.";
  }

  // Distinct categories for the filter dropdown. Best-effort — failures here
  // must NOT break the table rendering, so we swallow errors and fall back to
  // an empty list (the dropdown just shows "All categories").
  let categories: string[] = [];
  try {
    const { data: catRows } = await supabase
      .from("products")
      .select("category")
      .order("category", { ascending: true });
    categories = Array.from(
      new Set(
        ((catRows ?? []) as { category: string | null }[])
          .map((r) => r.category)
          .filter((c): c is string => Boolean(c))
      )
    );
  } catch {
    categories = [];
  }

  return (
    <AdminProductsClient
      products={products}
      total={total}
      page={page}
      pageSize={PAGE_SIZE}
      categories={categories}
      filters={{ q, category, status }}
      error={listError}
    />
  );
}
