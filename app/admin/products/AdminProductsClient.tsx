"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Plus,
  Pencil,
  Trash2,
  AlertCircle,
  PackageOpen,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import type { Product, ProductListItem } from "@/lib/types";
import { formatPrice } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import FilterBar from "./FilterBar";
import Pagination from "./Pagination";
import ProductFormModal from "./ProductFormModal";

interface AdminProductsClientProps {
  products: ProductListItem[];
  total: number;
  page: number;
  pageSize: number;
  categories: string[];
  filters: {
    q: string;
    category: string;
    status: "active" | "inactive" | "all";
  };
  error: string | null;
}

type ModalState =
  | { mode: "closed" }
  | { mode: "create" }
  | { mode: "edit"; product: Product };

export default function AdminProductsClient({
  products,
  total,
  page,
  pageSize,
  categories,
  filters,
  error,
}: AdminProductsClientProps) {
  const router = useRouter();
  const [modal, setModal] = useState<ModalState>({ mode: "closed" });

  // Track per-row pending state for optimistic toggles + delete spinners.
  // Keyed by product id; value is the in-flight action label.
  const [busyRow, setBusyRow] = useState<Record<string, "toggle" | "delete">>({});

  // Cache full product fetches so repeated edits don't hit the API.
  const productCache = useRef<Map<string, Product>>(new Map());

  // Optimistic local override for is_active so the UI flips before the server
  // round-trip completes. On error we revert. On success we rely on
  // `router.refresh()` to bring fresh server data.
  const [localActive, setLocalActive] = useState<Record<string, boolean>>({});

  function clearBusy(id: string) {
    setBusyRow((m) => {
      const next = { ...m };
      delete next[id];
      return next;
    });
  }

  function isActive(p: ProductListItem): boolean {
    return localActive[p.id] ?? p.is_active;
  }

  async function handleToggleActive(p: ProductListItem) {
    if (busyRow[p.id]) return;
    const next = !isActive(p);
    setLocalActive((m) => ({ ...m, [p.id]: next }));
    setBusyRow((m) => ({ ...m, [p.id]: "toggle" }));
    try {
      const res = await fetch(`/api/admin/products/${p.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: next }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        // Revert.
        setLocalActive((m) => ({ ...m, [p.id]: !next }));
        toast.error(data.error || "Failed to update status");
        return;
      }
      toast.success(next ? "Product activated" : "Product deactivated");
      router.refresh();
    } catch (err) {
      setLocalActive((m) => ({ ...m, [p.id]: !next }));
      toast.error("Network error", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      clearBusy(p.id);
    }
  }

  async function handleDelete(p: ProductListItem) {
    if (busyRow[p.id]) return;
    const ok = window.confirm(
      `Delete "${p.name}"?\n\nThis action cannot be undone.`
    );
    if (!ok) return;

    setBusyRow((m) => ({ ...m, [p.id]: "delete" }));
    try {
      const res = await fetch(`/api/admin/products/${p.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(data.error || "Failed to delete product");
        return;
      }
      toast.success("Product deleted");
      router.refresh();
    } catch (err) {
      toast.error("Network error", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      clearBusy(p.id);
    }
  }

  async function handleEdit(p: ProductListItem) {
    if (busyRow[p.id]) return;

    // Serve from cache if available.
    const cached = productCache.current.get(p.id);
    if (cached) {
      setModal({ mode: "edit", product: cached });
      return;
    }

    setBusyRow((m) => ({ ...m, [p.id]: "toggle" }));
    try {
      // Fetch the full product so the modal has description / variants /
      // metadata fields that are intentionally excluded from the list query.
      const res = await fetch(`/api/admin/products/${p.id}`, { method: "GET" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(data.error || "Failed to load product");
        return;
      }
      const data = (await res.json()) as { product: Product };
      productCache.current.set(p.id, data.product);
      setModal({ mode: "edit", product: data.product });
    } catch (err) {
      toast.error("Network error", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      clearBusy(p.id);
    }
  }

  function handleSaved() {
    // Drop any optimistic overrides so the next render reflects fresh server data.
    setLocalActive({});
    // Invalidate the cache — the product may have changed.
    productCache.current.clear();
    router.refresh();
  }

  return (
    <div className="container mx-auto px-4 sm:px-6 py-8 max-w-7xl">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl text-text">Products</h1>
          <p className="text-text-secondary text-sm mt-1">
            Manage the catalogue. {total.toLocaleString()}{" "}
            {total === 1 ? "product" : "products"} total.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModal({ mode: "create" })}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-cta text-white text-sm font-semibold rounded-md hover:bg-cta-dark transition-colors shadow-sm"
        >
          <Plus className="w-4 h-4" />
          New product
        </button>
      </div>

      {/* Server fetch error banner */}
      {error && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 px-4 py-3 bg-red-500/5 border border-red-500/30 rounded-md text-sm text-red-500"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">Failed to load products</p>
            <p className="text-red-500/80 text-xs mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Filters */}
      <FilterBar categories={categories} filters={filters} />

      {/* Table */}
      {products.length === 0 && !error ? (
        <EmptyState
          hasFilters={
            filters.q !== "" || filters.category !== "" || filters.status !== "all"
          }
          onCreate={() => setModal({ mode: "create" })}
        />
      ) : (
        <div className="border border-line rounded-md overflow-hidden bg-surface-50">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-100 border-b border-line">
                <tr className="text-left text-text-muted text-[11px] uppercase tracking-wider">
                  <th className="py-3 px-4 font-medium w-14"></th>
                  <th className="py-3 px-4 font-medium">Name</th>
                  <th className="py-3 px-4 font-medium hidden md:table-cell">
                    Category
                  </th>
                  <th className="py-3 px-4 font-medium">Price</th>
                  <th className="py-3 px-4 font-medium hidden lg:table-cell">
                    Stock
                  </th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium hidden xl:table-cell">
                    Updated
                  </th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {products.map((p) => {
                  const active = isActive(p);
                  const busy = busyRow[p.id];
                  const onSale =
                    !!p.compare_at_price && p.compare_at_price > p.price;
                  const thumb = p.images?.[0];
                  return (
                    <tr key={p.id} className="bg-surface hover:bg-surface-50/60 transition-colors">
                      <td className="py-3 px-4">
                        <div className="relative w-10 h-10 rounded-md overflow-hidden bg-surface-100 border border-line">
                          {thumb ? (
                            <Image
                              src={thumb}
                              alt=""
                              fill
                              sizes="40px"
                              className="object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-text-muted">
                              <PackageOpen className="w-4 h-4" />
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 max-w-[280px]">
                        <button
                          type="button"
                          onClick={() => handleEdit(p)}
                          className="text-left group block w-full"
                        >
                          <p className="text-text font-medium truncate group-hover:text-cta transition-colors">
                            {p.name}
                          </p>
                          <p className="text-text-muted text-xs font-mono truncate">
                            /{p.slug}
                          </p>
                        </button>
                      </td>

                      <td className="py-3 px-4 hidden md:table-cell">
                        <span className="text-text-secondary text-xs uppercase tracking-wider">
                          {p.category}
                        </span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-text font-semibold">
                            {formatPrice(p.price)}
                          </span>
                          {onSale && (
                            <span className="text-text-muted text-[11px] line-through">
                              {formatPrice(p.compare_at_price!)}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 hidden lg:table-cell">
                        <span
                          className={cn(
                            "text-sm",
                            p.stock_quantity === 0
                              ? "text-red-500 font-semibold"
                              : p.stock_quantity < 10
                              ? "text-amber-500"
                              : "text-text-secondary"
                          )}
                        >
                          {p.stock_quantity}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(p)}
                          disabled={busy === "toggle"}
                          className={cn(
                            "relative inline-flex items-center h-6 w-11 rounded-full transition-colors",
                            active ? "bg-cta" : "bg-surface-200",
                            busy === "toggle" && "opacity-60 cursor-wait"
                          )}
                          role="switch"
                          aria-checked={active}
                          aria-label={`Toggle ${p.name} active state`}
                        >
                          <span
                            className={cn(
                              "inline-block w-4 h-4 bg-white rounded-full shadow transform transition-transform",
                              active ? "translate-x-6" : "translate-x-1"
                            )}
                          />
                        </button>
                      </td>

                      <td className="py-3 px-4 hidden xl:table-cell">
                        <span className="text-text-muted text-xs">
                          {new Date(p.updated_at).toLocaleDateString("en-IN", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleEdit(p)}
                            disabled={!!busy}
                            className="p-2 text-text-muted hover:text-text hover:bg-surface-100 rounded-md transition-colors disabled:opacity-50"
                            aria-label={`Edit ${p.name}`}
                            title="Edit"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p)}
                            disabled={!!busy}
                            className="p-2 text-text-muted hover:text-red-500 hover:bg-red-500/5 rounded-md transition-colors disabled:opacity-50"
                            aria-label={`Delete ${p.name}`}
                            title="Delete"
                          >
                            {busy === "delete" ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination */}
      <Pagination total={total} page={page} pageSize={pageSize} />

      {/* Create / Edit modal */}
      <ProductFormModal
        mode={modal.mode === "edit" ? "edit" : "create"}
        isOpen={modal.mode !== "closed"}
        initial={modal.mode === "edit" ? modal.product : null}
        categories={categories}
        onClose={() => setModal({ mode: "closed" })}
        onSaved={handleSaved}
      />
    </div>
  );
}

function EmptyState({
  hasFilters,
  onCreate,
}: {
  hasFilters: boolean;
  onCreate: () => void;
}) {
  return (
    <div className="border border-dashed border-line rounded-md bg-surface-50/40 py-20 px-6 flex flex-col items-center justify-center text-center">
      <PackageOpen className="w-10 h-10 text-text-muted mb-4" />
      <h3 className="font-serif text-xl text-text mb-2">
        {hasFilters ? "No products match these filters" : "No products yet"}
      </h3>
      <p className="text-text-secondary text-sm max-w-sm">
        {hasFilters
          ? "Try clearing a filter or searching for something else."
          : "Add your first product to start building the catalogue."}
      </p>
      {!hasFilters && (
        <button
          type="button"
          onClick={onCreate}
          className="mt-6 inline-flex items-center gap-2 px-4 py-2 bg-cta text-white text-sm font-semibold rounded-md hover:bg-cta-dark transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add product
        </button>
      )}
    </div>
  );
}
