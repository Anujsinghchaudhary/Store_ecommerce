"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { Check, Package } from "lucide-react";

interface OrderConfirmationContentProps {
  orderId: string;
}

export default function OrderConfirmationContent({
  orderId,
}: OrderConfirmationContentProps) {
  return (
    <div className="min-h-screen flex items-center justify-center pt-20 px-6 relative overflow-hidden">
      {/* Background elements */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-accent/5 blur-[120px] rounded-full pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-[500px]"
      >
        <div className="bg-surface-50 border border-line p-10 md:p-16 text-center">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.3, type: "spring", stiffness: 200, damping: 20 }}
            className="w-20 h-20 border border-line rounded-full flex items-center justify-center mx-auto mb-10 bg-surface-100"
          >
            <Check className="w-8 h-8 text-text" strokeWidth={1.5} />
          </motion.div>

          <h1 className="font-serif text-3xl md:text-4xl text-text mb-4">Order Confirmed</h1>
          <p className="font-sans text-sm text-text-secondary leading-relaxed mb-8">
            Thank you for your purchase. Your order has been received and is now being processed by our artisans.
          </p>

          <div className="py-6 border-y border-line mb-8">
            <span className="font-sans text-xs tracking-widest uppercase text-text-muted block mb-2">Order Reference</span>
            <span className="font-serif text-xl text-text tracking-widest">{orderId.slice(0, 8).toUpperCase()}</span>
          </div>

          <div className="flex items-start gap-4 text-left bg-surface-100 border border-line p-6 mb-10">
            <Package className="w-5 h-5 text-text-muted shrink-0 mt-1" />
            <div>
              <h3 className="font-sans text-sm text-text mb-1">Shipping Notification</h3>
              <p className="font-sans text-xs text-text-muted leading-relaxed">
                You will receive an email confirmation shortly, followed by shipping updates once your piece leaves our atelier.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <Link
              href="/account"
              className="w-full py-4 bg-text text-surface font-sans font-bold text-sm uppercase tracking-widest hover:bg-text/90 transition-colors flex items-center justify-center"
            >
              View Order Status
            </Link>
            <Link
              href="/shop"
              className="w-full py-4 bg-surface border border-line text-text font-sans text-sm uppercase tracking-widest hover:border-line transition-colors flex items-center justify-center"
            >
              Continue Exploring
            </Link>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
