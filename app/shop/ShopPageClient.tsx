"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Search,
  X,
  Filter,
  SlidersHorizontal,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";
import ProductCard from "@/components/product/ProductCard";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils/cn";

const categories = [
  { label: "All", value: "" },
  { label: "Watches", value: "watches" },
  { label: "Leather", value: "leather" },
  { label: "Accessories", value: "accessories" },
  { label: "Fragrances", value: "fragrances" },
  { label: "Eyewear", value: "eyewear" },
  { label: "Essentials", value: "essentials" },
];

const sortOptions = [
  { label: "Newest", value: "newest" },
  { label: "Price: Low to High", value: "price-asc" },
  { label: "Price: High to Low", value: "price-desc" },
];

/**
 * Server-driven price bands. Values are min/max in INR (whole rupees).
 * `max: undefined` means "no upper bound" — we don't send it as a query param.
 */
const priceRanges: Array<{
  label: string;
  value: string;
  min: number;
  max?: number;
}> = [
  { label: "Under ₹999", value: "under-999", min: 0, max: 999 },
  { label: "₹999 – ₹4,999", value: "999-4999", min: 999, max: 4999 },
  { label: "₹5,000 – ₹19,999", value: "5000-19999", min: 5000, max: 19999 },
  { label: "Over ₹20,000", value: "over-20000", min: 20000 },
];

interface ShopPageClientProps {
  products: Product[];
  total: number;
  page: number;
  pageSize: number;
}

/**
 * Marketplace shop page. Sidebar filters on desktop, slide-up sheet on mobile.
 *
 * All filters (category, search, price band, sort, page) are URL-driven and
 * server-applied — the products array we receive is already filtered + paged.
 * The previous client-side price/rating filters were misleading because they
 * only filtered the visible page, not the entire catalogue.
 */
export default function ShopPageClient({
  products,
  total,
  page,
  pageSize,
}: ShopPageClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  const currentCategory = searchParams.get("category") || "";
  const currentSort = searchParams.get("sort") || "newest";
  const currentMin = searchParams.get("min") || "";
  const currentMax = searchParams.get("max") || "";

  // Derive the active price band value from the URL min/max so the radio
  // group reflects what the server actually filtered by.
  const activePrice =
    priceRanges.find(
      (r) =>
        String(r.min) === currentMin &&
        String(r.max ?? "") === currentMax
    )?.value ?? "";

  // Sync local search box when URL changes (e.g. browser back).
  useEffect(() => {
    setSearch(searchParams.get("search") || "");
  }, [searchParams]);

  function updateParams(updates: Record<string, string>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v) params.set(k, v);
      else params.delete(k);
    }
    startTransition(() =>
      router.replace(`/shop?${params.toString()}`, { scroll: false })
    );
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    updateParams({ search, page: "" });
  }

  function setPriceBand(value: string) {
    if (value === activePrice) {
      // Toggle off
      updateParams({ min: "", max: "", page: "" });
      return;
    }
    const r = priceRanges.find((x) => x.value === value);
    if (!r) return;
    updateParams({
      min: String(r.min),
      max: r.max !== undefined ? String(r.max) : "",
      page: "",
    });
  }

  function clearAllFilters() {
    setSearch("");
    updateParams({
      category: "",
      search: "",
      min: "",
      max: "",
      page: "",
    });
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  const hasFilters =
    currentCategory ||
    searchParams.get("search") ||
    currentMin ||
    currentMax;

  return (
    <div className="container mx-auto px-4 sm:px-6 py-6 lg:py-10">
      {/* Page header + result count */}
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-text">
            {currentCategory
              ? categories.find((c) => c.value === currentCategory)?.label || "Shop"
              : "All Products"}
          </h1>
          <p className="text-text-secondary text-sm mt-1">
            {total === 0 ? (
              "No results"
            ) : (
              <>
                Showing <span className="text-text">{from}</span>–
                <span className="text-text">{to}</span> of{" "}
                <span className="text-text">{total}</span>{" "}
                {total === 1 ? "result" : "results"}
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {isPending && (
            <Loader2
              className="w-4 h-4 text-text-muted animate-spin"
              aria-label="Loading"
            />
          )}
          {/* Sort dropdown — visible on all sizes */}
          <div className="relative">
            <select
              value={currentSort}
              onChange={(e) => updateParams({ sort: e.target.value, page: "" })}
              className="appearance-none bg-surface-100 border border-line rounded-md pl-3 pr-9 py-2 text-text text-sm font-medium focus:outline-none focus:border-accent/50"
            >
              {sortOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Sort: {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted pointer-events-none" />
          </div>

          {/* Mobile filters button */}
          <button
            onClick={() => setIsMobileFiltersOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 border border-line bg-surface-100 rounded-md text-sm font-medium text-text hover:bg-surface-200 transition-colors"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters
          </button>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 lg:gap-8">
        {/* Sidebar — desktop */}
        <aside className="hidden lg:block w-60 shrink-0 sticky top-[150px] self-start">
          <FilterPanel
            search={search}
            setSearch={setSearch}
            handleSearch={handleSearch}
            currentCategory={currentCategory}
            updateParams={updateParams}
            activePrice={activePrice}
            setPriceBand={setPriceBand}
          />
        </aside>

        {/* Main */}
        <div className="flex-1 min-w-0">
          {/* Active filter chips */}
          {hasFilters && (
            <div className="flex items-center gap-2 mb-5 flex-wrap">
              <span className="text-text-muted text-xs uppercase tracking-wider mr-1">
                Active:
              </span>
              {currentCategory && (
                <FilterChip
                  label={
                    categories.find((c) => c.value === currentCategory)?.label ??
                    currentCategory
                  }
                  onClear={() => updateParams({ category: "", page: "" })}
                />
              )}
              {searchParams.get("search") && (
                <FilterChip
                  label={`"${searchParams.get("search")}"`}
                  onClear={() => {
                    setSearch("");
                    updateParams({ search: "", page: "" });
                  }}
                />
              )}
              {activePrice && (
                <FilterChip
                  label={
                    priceRanges.find((p) => p.value === activePrice)?.label ??
                    activePrice
                  }
                  onClear={() => updateParams({ min: "", max: "", page: "" })}
                />
              )}
              <button
                onClick={clearAllFilters}
                className="text-xs text-cta font-semibold hover:underline ml-1"
              >
                Clear all
              </button>
            </div>
          )}

          {/* Products grid — denser, marketplace-style */}
          {products.length === 0 ? (
            <div className="py-20 flex flex-col items-center justify-center text-center border border-dashed border-line bg-surface-50/40 rounded-xl">
              <h3 className="font-serif text-xl font-bold text-text mb-2">
                Nothing matches yet
              </h3>
              <p className="text-text-muted max-w-sm text-sm">
                Try removing a filter or searching for something else.
              </p>
              <button
                onClick={clearAllFilters}
                className="mt-6 px-5 py-2.5 bg-cta text-white text-sm font-semibold rounded-md hover:bg-cta-dark transition-colors"
              >
                Clear all filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
              {products.map((p, i) => (
                <ProductCard key={p.id} product={p} priority={i < 5} />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <ShopPagination
              page={page}
              totalPages={totalPages}
              onChange={(target) => updateParams({ page: String(target) })}
              isPending={isPending}
            />
          )}
        </div>
      </div>

      {/* Mobile filter sheet — CSS transition, no framer-motion */}
      <div
        className={cn(
          "fixed inset-0 z-[100] lg:hidden bg-text/40 backdrop-blur-sm transition-opacity duration-300",
          isMobileFiltersOpen
            ? "opacity-100"
            : "opacity-0 pointer-events-none"
        )}
        onClick={() => setIsMobileFiltersOpen(false)}
      />
      <div
        className={cn(
          "fixed inset-x-0 bottom-0 z-[101] lg:hidden bg-surface border-t border-line rounded-t-2xl max-h-[85vh] flex flex-col transition-transform duration-300 ease-out",
          isMobileFiltersOpen ? "translate-y-0" : "translate-y-full"
        )}
      >
        <div className="p-4 border-b border-line flex justify-between items-center">
          <h3 className="font-bold text-lg text-text flex items-center gap-2">
            <Filter className="w-5 h-5" /> Filters
          </h3>
          <button
            onClick={() => setIsMobileFiltersOpen(false)}
            className="p-2 text-text-muted hover:text-text"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">
          <FilterPanel
            search={search}
            setSearch={setSearch}
            handleSearch={(e) => {
              handleSearch(e);
              setIsMobileFiltersOpen(false);
            }}
            currentCategory={currentCategory}
            updateParams={(u) => {
              updateParams(u);
              setIsMobileFiltersOpen(false);
            }}
            activePrice={activePrice}
            setPriceBand={(v) => {
              setPriceBand(v);
              setIsMobileFiltersOpen(false);
            }}
          />
        </div>
      </div>
    </div>
  );
}

// ---------- Sub-components ----------

interface FilterPanelProps {
  search: string;
  setSearch: (v: string) => void;
  handleSearch: (e: React.FormEvent) => void;
  currentCategory: string;
  updateParams: (u: Record<string, string>) => void;
  activePrice: string;
  setPriceBand: (v: string) => void;
}

function FilterPanel({
  search,
  setSearch,
  handleSearch,
  currentCategory,
  updateParams,
  activePrice,
  setPriceBand,
}: FilterPanelProps) {
  return (
    <div className="space-y-6">
      {/* Search */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted mb-2">
          Search
        </h3>
        <form onSubmit={handleSearch} className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products..."
            className="w-full bg-surface-100 border border-line rounded-md pl-9 pr-8 py-2 text-text text-sm focus:outline-none focus:border-accent/50"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                updateParams({ search: "", page: "" });
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted hover:text-text"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>
      </div>

      {/* Categories */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted mb-2">
          Category
        </h3>
        <div className="flex flex-col gap-1">
          {categories.map((cat) => (
            <button
              key={cat.value}
              onClick={() => updateParams({ category: cat.value, page: "" })}
              className={cn(
                "text-left text-sm px-2 py-1.5 rounded-md transition-colors",
                currentCategory === cat.value
                  ? "bg-cta/10 text-cta font-semibold"
                  : "text-text-secondary hover:bg-surface-100 hover:text-text"
              )}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Price */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted mb-2">
          Price
        </h3>
        <div className="flex flex-col gap-1.5">
          {priceRanges.map((r) => (
            <label
              key={r.value}
              className="flex items-center gap-2 text-sm text-text-secondary hover:text-text cursor-pointer"
            >
              <input
                type="radio"
                name="price"
                checked={activePrice === r.value}
                onChange={() => setPriceBand(r.value)}
                className="accent-cta"
              />
              {r.label}
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

function FilterChip({
  label,
  onClear,
}: {
  label: string;
  onClear: () => void;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-surface-100 border border-line rounded-full text-xs text-text">
      {label}
      <button
        onClick={onClear}
        className="hover:text-cta"
        aria-label={`Remove ${label} filter`}
      >
        <X className="w-3 h-3" />
      </button>
    </span>
  );
}

function ShopPagination({
  page,
  totalPages,
  onChange,
  isPending,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  isPending: boolean;
}) {
  const pages = buildPageWindow(page, totalPages);
  return (
    <nav
      className={cn(
        "mt-8 flex items-center justify-center gap-1 flex-wrap",
        isPending && "opacity-60"
      )}
      aria-label="Pagination"
    >
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1 || isPending}
        className="inline-flex items-center gap-1 px-3 py-1.5 border border-line bg-surface text-text text-xs font-medium rounded-md hover:bg-surface-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        aria-label="Previous page"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
        Prev
      </button>
      {pages.map((p, i) =>
        p === "…" ? (
          <span
            key={`ellipsis-${i}`}
            className="px-2 text-text-muted text-xs select-none"
            aria-hidden
          >
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            disabled={isPending}
            aria-current={p === page ? "page" : undefined}
            className={cn(
              "min-w-[32px] px-2 py-1.5 text-xs font-medium rounded-md border transition-colors",
              p === page
                ? "bg-cta border-cta text-white"
                : "bg-surface border-line text-text hover:bg-surface-100"
            )}
          >
            {p}
          </button>
        )
      )}
      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages || isPending}
        className="inline-flex items-center gap-1 px-3 py-1.5 border border-line bg-surface text-text text-xs font-medium rounded-md hover:bg-surface-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        aria-label="Next page"
      >
        Next
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </nav>
  );
}

function buildPageWindow(current: number, total: number): (number | "…")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const window: (number | "…")[] = [];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);
  window.push(1);
  if (left > 2) window.push("…");
  for (let i = left; i <= right; i++) window.push(i);
  if (right < total - 1) window.push("…");
  window.push(total);
  return window;
}
