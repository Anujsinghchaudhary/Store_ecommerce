"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X, Minus, Plus, Trash2, ShoppingBag } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCartStore } from "@/lib/store/cart";
import { formatPrice } from "@/lib/utils/format";
import { useCart } from "@/lib/hooks/useCart";

export default function CartDrawer() {
  const { isOpen, closeCart, items, removeItem, updateQuantity } = useCartStore();
  const { subtotal, isHydrated } = useCart();

  if (!isHydrated) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeCart}
            className="fixed inset-0 bg-text/40 backdrop-blur-sm z-[100]"
          />

          {/* Drawer */}
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed top-0 right-0 h-full w-full sm:w-[420px] bg-surface border-l border-line z-[101] flex flex-col shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-line">
              <h2 className="font-serif text-2xl font-semibold text-text tracking-tight">Your Cart</h2>
              <button
                onClick={closeCart}
                className="text-text-secondary hover:text-text transition-colors p-2"
                aria-label="Close cart"
              >
                <X className="w-6 h-6 stroke-[1.5]" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-6 scrollbar-none">
              {items.length === 0 ? (
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="h-full flex flex-col items-center justify-center text-center gap-6"
                >
                  <div className="w-20 h-20 rounded-full bg-surface-100 flex items-center justify-center">
                    <ShoppingBag className="w-10 h-10 text-text-muted stroke-[1]" />
                  </div>
                  <div className="space-y-2">
                    <p className="font-sans text-text text-lg font-medium tracking-wide">Your cart is empty</p>
                    <p className="font-sans text-text-secondary text-sm">Browse our latest products and find something you love.</p>
                  </div>
                  <Link 
                    href="/shop" 
                    onClick={closeCart}
                    className="mt-4 px-8 py-4 bg-text text-surface font-sans font-semibold text-sm uppercase tracking-widest hover:bg-text/90 transition-colors rounded-md"
                  >
                    Start Shopping
                  </Link>
                </motion.div>
              ) : (
                <div className="flex flex-col gap-8">
                  <AnimatePresence initial={false}>
                    {items.map((item) => {
                      const variantId = item.variant 
                        ? `${item.variant.color}-${item.variant.size}-${item.variant.material}`
                        : "default";
                      const key = `${item.product.id}-${variantId}`;

                      return (
                        <motion.div
                          key={key}
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0, scale: 0.95 }}
                          transition={{ duration: 0.2 }}
                          className="flex gap-4 group"
                        >
                          <div className="relative w-24 h-32 bg-surface-100 overflow-hidden rounded-md">
                            <Image
                              src={item.product.images[0] || "/placeholder.jpg"}
                              alt={item.product.name}
                              fill
                              className="object-cover transition-transform duration-500 group-hover:scale-105"
                            />
                          </div>
                          
                          <div className="flex-1 flex flex-col py-1">
                            <div className="flex justify-between items-start gap-4">
                              <div>
                                <h3 className="font-sans text-text font-medium text-sm leading-snug line-clamp-2">
                                  {item.product.name}
                                </h3>
                                {item.variant && (
                                  <p className="font-sans text-text-secondary text-xs mt-1.5 uppercase tracking-wider">
                                    {[item.variant.color, item.variant.size, item.variant.material].filter(Boolean).join(" / ")}
                                  </p>
                                )}
                              </div>
                              <p className="font-sans text-text text-sm whitespace-nowrap">
                                {formatPrice(item.product.price)}
                              </p>
                            </div>

                            <div className="mt-auto flex items-center justify-between">
                              <div className="flex items-center border border-line rounded-md">
                                <button
                                  onClick={() => updateQuantity(item.product.id, item.quantity - 1, item.variant)}
                                  className="w-8 h-8 flex items-center justify-center text-text-secondary hover:text-text transition-colors"
                                  disabled={item.quantity <= 1}
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="font-sans text-text text-xs w-6 text-center tabular-nums">
                                  {item.quantity}
                                </span>
                                <button
                                  onClick={() => updateQuantity(item.product.id, item.quantity + 1, item.variant)}
                                  className="w-8 h-8 flex items-center justify-center text-text-secondary hover:text-text transition-colors"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                              
                              <button
                                onClick={() => removeItem(item.product.id, item.variant)}
                                className="text-text-muted hover:text-red-500 transition-colors p-2"
                                aria-label="Remove item"
                              >
                                <Trash2 className="w-4 h-4 stroke-[1.5]" />
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}
            </div>

            {/* Footer */}
            {items.length > 0 && (
              <div className="p-6 border-t border-line bg-surface-50">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-sans text-text-secondary tracking-wide text-sm">Subtotal</span>
                  <span className="font-sans font-semibold text-text text-xl">{formatPrice(subtotal)}</span>
                </div>
                <p className="font-sans text-text-muted text-xs mb-6">
                  Shipping &amp; taxes calculated at checkout
                </p>
                <Link
                  href="/checkout"
                  onClick={closeCart}
                  className="block w-full text-center px-8 py-4 bg-text text-surface font-sans font-semibold text-sm uppercase tracking-widest hover:bg-text/90 transition-colors rounded-md"
                >
                  Proceed to Checkout
                </Link>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
