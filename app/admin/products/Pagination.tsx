"use client";

import { useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface PaginationProps {
  total: number;
  page: number;
  pageSize: number;
}

/**
 * Compact paginator that mutates the `page` URL param via `router.replace`
 * inside `useTransition`, preserving all other query params (filters).
 *
 * Renders nothing if there's only one page worth of results.
 */
export default function Pagination({ total, page, pageSize }: PaginationProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1) return null;

  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  function goTo(target: number) {
    if (target < 1 || target > totalPages || target === page) return;
    const params = new URLSearchParams(searchParams.toString());
    if (target === 1) params.delete("page");
    else params.set("page", String(target));
    startTransition(() => {
      router.replace(`?${params.toString()}`, { scroll: false });
    });
  }

  // Build a compact page window: always show first, last, current ±1, with
  // ellipsis fillers in between.
  const pages = buildPageWindow(page, totalPages);

  return (
    <div
      className={cn(
        "mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3",
        isPending && "opacity-60"
      )}
    >
      <p className="text-text-secondary text-xs">
        Showing <span className="text-text font-medium">{from}</span>–
        <span className="text-text font-medium">{to}</span> of{" "}
        <span className="text-text font-medium">{total}</span>
      </p>

      <nav className="flex items-center gap-1" aria-label="Pagination">
        <button
          type="button"
          onClick={() => goTo(page - 1)}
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
              onClick={() => goTo(p)}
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
          onClick={() => goTo(page + 1)}
          disabled={page >= totalPages || isPending}
          className="inline-flex items-center gap-1 px-3 py-1.5 border border-line bg-surface text-text text-xs font-medium rounded-md hover:bg-surface-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          aria-label="Next page"
        >
          Next
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </nav>
    </div>
  );
}

/**
 * Build a compact list of page numbers with ellipsis markers. Always shows
 * first and last, current, and one neighbour on each side. Examples:
 *   total=3, current=2  → [1, 2, 3]
 *   total=12, current=1 → [1, 2, 3, …, 12]
 *   total=12, current=6 → [1, …, 5, 6, 7, …, 12]
 *   total=12, current=12 → [1, …, 10, 11, 12]
 */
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
