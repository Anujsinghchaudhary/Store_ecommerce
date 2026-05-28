"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartItem, CartState, Product, ProductVariant } from "@/lib/types";

function variantKey(variant?: ProductVariant): string {
  if (!variant) return "default";
  return `${variant.size || ""}-${variant.color || ""}-${variant.material || ""}`;
}

function findItemIndex(
  items: CartItem[],
  productId: string,
  variant?: ProductVariant
): number {
  return items.findIndex(
    (item) =>
      item.product.id === productId &&
      variantKey(item.variant) === variantKey(variant)
  );
}

/**
 * Lightweight product snapshot stored in localStorage.
 * Only the fields needed to render the cart drawer, checkout summary, and
 * the post-hydration "Quick add" button (which reads variants) are persisted.
 */
interface StoredProduct {
  id: string;
  name: string;
  slug: string;
  price: number;
  images: string[];
  category: string;
  variants?: ProductVariant[];
}

interface StoredCartItem {
  product: StoredProduct;
  variant?: ProductVariant;
  quantity: number;
}

function toStoredItem(item: CartItem): StoredCartItem {
  return {
    product: {
      id: item.product.id,
      name: item.product.name,
      slug: item.product.slug,
      price: item.product.price,
      images: item.product.images,
      category: item.product.category,
      variants: item.product.variants,
    },
    variant: item.variant,
    quantity: item.quantity,
  };
}

function fromStoredItem(item: StoredCartItem): CartItem {
  return {
    // Cast back to Product. The persisted shape doesn't carry description /
    // metadata, but the cart UI never reads those so they remain undefined
    // safely (Product type has them as nullable).
    product: {
      ...item.product,
      variants: item.product.variants ?? [],
    } as Product,
    variant: item.variant,
    quantity: item.quantity,
  };
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,

      addItem: (product: Product, quantity = 1, variant?: ProductVariant) => {
        set((state) => {
          const existingIndex = findItemIndex(state.items, product.id, variant);
          if (existingIndex > -1) {
            const updated = [...state.items];
            updated[existingIndex] = {
              ...updated[existingIndex],
              quantity: updated[existingIndex].quantity + quantity,
            };
            return { items: updated, isOpen: true };
          }
          return {
            items: [...state.items, { product, variant, quantity }],
            isOpen: true,
          };
        });
      },

      removeItem: (productId: string, variant?: ProductVariant) => {
        set((state) => ({
          items: state.items.filter(
            (item) =>
              !(
                item.product.id === productId &&
                variantKey(item.variant) === variantKey(variant)
              )
          ),
        }));
      },

      updateQuantity: (
        productId: string,
        quantity: number,
        variant?: ProductVariant
      ) => {
        if (quantity <= 0) {
          get().removeItem(productId, variant);
          return;
        }
        set((state) => {
          const index = findItemIndex(state.items, productId, variant);
          if (index === -1) return state;
          const updated = [...state.items];
          updated[index] = { ...updated[index], quantity };
          return { items: updated };
        });
      },

      clearCart: () => set({ items: [] }),
      toggleCart: () => set((s) => ({ isOpen: !s.isOpen })),
      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),

      total: () =>
        get().items.reduce(
          (sum, item) => sum + item.product.price * item.quantity,
          0
        ),

      itemCount: () =>
        get().items.reduce((sum, item) => sum + item.quantity, 0),
    }),
    {
      name: "grablt-cart",
      partialize: (state) => ({
        items: state.items.map(toStoredItem),
      }),
      // Hydrate stored items back to CartItem shape on load.
      merge: (persisted, current) => {
        const stored = persisted as { items?: StoredCartItem[] };
        if (!stored?.items) return current;
        return {
          ...current,
          items: stored.items.map(fromStoredItem),
        };
      },
    }
  )
);
