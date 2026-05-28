"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, X, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface FilterBarProps {
  categories: string[];
  filters: {
    q: string;
    category: string;
    status: "active" | "inactive" | "all";
  };
}

/**
 * URL-driven filter controls for the admin products table.
 *
 * All state lives in the query string so navigating back/forward restores the
 * exact filter view. Changes are pushed via `router.replace` inside
 * `useTransition` so React shows a pending indicator while the server-rendered
 * page re-fetches.
 */
export default function FilterBar({ categories, filters }: FilterBarProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  // Local search state so typing feels instant; debounced into the URL.
  const [search, setSearch] = useState(filters.q);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFirstRender = useRef(true);

  // Sync local state when filters prop changes (e.g. browser nav).
  useEffect(() => {
    setSearch(filters.q);
  }, [filters.q]);

  // Debounce search input → URL param.
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      pushParams({ q: search, page: "1" });
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  function pushParams(updates: Record<string, string>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v) params.set(k, v);
      else params.delete(k);
    }
    startTransition(() => {
      router.replace(`?${params.toString()}`, { scroll: false });
    });
  }

  const hasActiveFilters =
    filters.q !== "" || filters.category !== "" || filters.status !== "all";

  return (
    <div className="bg-surface-50 border border-line rounded-md p-4 mb-6">
      <div className="grid grid-cols-1 md:grid-cols-[1fr_220px_180px_auto] gap-3 items-center">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or slug..."
            className="w-full bg-surface border border-line rounded-md pl-9 pr-9 py-2 text-text text-sm placeholder:text-text-muted focus:outline-none focus:border-accent/50"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-text-muted hover:text-text"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Category */}
        <select
          value={filters.category}
          onChange={(e) => pushParams({ category: e.target.value, page: "1" })}
          className="w-full bg-surface border border-line rounded-md px-3 py-2 text-text text-sm focus:outline-none focus:border-accent/50"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        {/* Status */}
        <select
          value={filters.status}
          onChange={(e) =>
            pushParams({
              status: e.target.value === "all" ? "" : e.target.value,
              page: "1",
            })
          }
          className="w-full bg-surface border border-line rounded-md px-3 py-2 text-text text-sm focus:outline-none focus:border-accent/50"
        >
          <option value="all">All statuses</option>
          <option value="active">Active only</option>
          <option value="inactive">Inactive only</option>
        </select>

        {/* Clear / pending indicator */}
        <div className="flex items-center gap-2 justify-end min-w-[80px]">
          {isPending && (
            <Loader2 className="w-4 h-4 text-text-muted animate-spin" aria-label="Loading" />
          )}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                pushParams({ q: "", category: "", status: "", page: "1" });
              }}
              className={cn(
                "text-xs font-semibold text-cta hover:underline whitespace-nowrap",
                isPending && "opacity-50"
              )}
            >
              Clear filters
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
