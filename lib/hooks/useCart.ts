"use client";

import { useCartStore } from "@/lib/store/cart";
import { useEffect, useState } from "react";

/**
 * SSR-safe cart selectors.
 *
 * Each selector subscribes to a narrow slice of the store so a render of
 * the cart drawer doesn't churn the header badge and vice versa.
 *
 * `isHydrated` flips to `true` after the first effect runs — until then the
 * derived counts return zero so server-rendered HTML matches client output.
 */

/** Total number of items across all cart entries (sum of quantities). */
export function useCartItemCount(): number {
  const items = useCartStore((s) => s.items);
  const isHydrated = useIsHydrated();
  if (!isHydrated) return 0;
  return items.reduce((sum, i) => sum + i.quantity, 0);
}

/** Sum of (price × quantity) across the cart. */
export function useCartSubtotal(): number {
  const items = useCartStore((s) => s.items);
  const isHydrated = useIsHydrated();
  if (!isHydrated) return 0;
  return items.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
}

/** Tracks whether the persisted store has hydrated on the client. */
function useIsHydrated(): boolean {
  const [isHydrated, setIsHydrated] = useState(false);
  useEffect(() => setIsHydrated(true), []);
  return isHydrated;
}

/**
 * Aggregated hook used by older callers.
 *
 * Note: this still subscribes to the full store (`items`) so anything reading
 * `subtotal` re-renders on every cart change. New code should prefer the
 * narrow selectors above.
 */
export function useCart() {
  const items = useCartStore((s) => s.items);
  const itemCount = useCartItemCount();
  const subtotal = useCartSubtotal();
  const isHydrated = useIsHydrated();
  return {
    items,
    itemCount,
    subtotal,
    isHydrated,
  };
}
