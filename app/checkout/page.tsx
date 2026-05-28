"use client";

import { useState, useRef } from "react";
import Image from "next/image";
import Script from "next/script";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { MapPin, CreditCard, ShoppingBag, ChevronLeft, Lock } from "lucide-react";
import { useCartStore } from "@/lib/store/cart";
import { formatPrice } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

declare global {
  interface Window {
    Razorpay: new (options: Record<string, unknown>) => { open: () => void };
  }
}

const addressSchema = z.object({
  full_name: z.string().min(2, "Name is required"),
  phone: z.string().min(10, "Valid phone number required"),
  address_line1: z.string().min(5, "Address is required"),
  address_line2: z.string().optional(),
  city: z.string().min(2, "City is required"),
  state: z.string().min(2, "State is required"),
  postal_code: z.string().min(5, "Valid postal code required"),
  country: z.string().min(1),
});

type AddressForm = z.infer<typeof addressSchema>;

export default function CheckoutPage() {
  const { items, total, clearCart } = useCartStore();
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [step, setStep] = useState<"address" | "payment">("address");
  const [razorpayReady, setRazorpayReady] = useState(false);
  const router = useRouter();
  const cartTotal = total();
  // M4: Idempotency key ref — generated once per payment attempt
  const idempotencyKeyRef = useRef<string | null>(null);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<AddressForm>({
    resolver: zodResolver(addressSchema),
    defaultValues: { country: "India" },
  });

  const handlePayment = async () => {
    setIsProcessing(true);

    // M4: Generate idempotency key for this payment attempt
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = crypto.randomUUID();
    }

    try {
      const address = getValues();

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((item) => ({
            product_id: item.product.id,
            product_name: item.product.name,
            product_image: item.product.images?.[0] || "",
            quantity: item.quantity,
            // unit_price is sent for reference but server uses DB price (C2)
            unit_price: item.product.price,
            variant: item.variant,
          })),
          shipping_address: address,
          idempotency_key: idempotencyKeyRef.current,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        const msg = errData?.error || "Failed to create order";
        throw new Error(msg);
      }

      const orderData = await res.json();

      // Razorpay's checkout.js is mounted via <Script strategy="lazyOnload" />
      // below when step === "payment". By the time the user clicks Pay, the
      // script has typically loaded and set razorpayReady=true (or
      // window.Razorpay is already populated from a prior load). Either signal
      // is sufficient to open the modal; otherwise we surface a retry-friendly
      // error and let the user click again once the script finishes loading.
      // NOTE: SRI pinning is deferred — Razorpay rotates their checkout.js
      // frequently and a stale hash blocks all payments. If you add SRI,
      // generate the real hash and set up CI monitoring for hash rotation.
      if (window.Razorpay || razorpayReady) {
        openRazorpayModal(orderData, address);
        return;
      }

      setPaymentError("Payment gateway is still loading. Please try again in a moment.");
      setIsProcessing(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Payment failed. Please try again.";
      setPaymentError(msg);
      setIsProcessing(false);
    }
  };

  function openRazorpayModal(
    orderData: Record<string, unknown>,
    address: AddressForm
  ) {
    const options = {
      key: orderData.razorpay_key,
      amount: orderData.amount,
      currency: orderData.currency,
      name: "Grablt",
      description: "Order Payment",
      order_id: orderData.razorpay_order_id,
      handler: async (response: Record<string, unknown>) => {
        const verifyRes = await fetch("/api/verify-payment", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...response,
            order_id: orderData.order_id,
          }),
        });

        if (verifyRes.ok) {
          clearCart();
          idempotencyKeyRef.current = null;
          router.push(`/order-confirmation?order_id=${orderData.order_id}`);
        } else {
          setPaymentError("Payment verification failed. Please contact support.");
          setIsProcessing(false);
        }
      },
      prefill: {
        name: address.full_name,
        contact: address.phone,
      },
      theme: {
        color: "#4f46e5",
        backdrop_color: "rgba(10, 10, 10, 0.9)",
      },
      modal: {
        ondismiss: () => setIsProcessing(false),
      },
    };

    const razorpay = new window.Razorpay(options);
    razorpay.open();
  }

  const onAddressSubmit = () => setStep("payment");

  if (items.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center pt-20">
        <div className="text-center">
          <ShoppingBag className="w-16 h-16 text-text-muted mx-auto mb-6" />
          <h1 className="font-serif text-4xl text-text mb-4">Cart is Empty</h1>
          <p className="font-sans text-text-secondary mb-8">Add some pieces to your cart to proceed.</p>
          <Link href="/shop" className="font-sans text-sm tracking-widest uppercase text-accent border-b border-accent pb-1">
            Discover Collection
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-32 pb-16">
      {step === "payment" && (
        <Script
          src="https://checkout.razorpay.com/v1/checkout.js"
          strategy="lazyOnload"
          onLoad={() => setRazorpayReady(true)}
          onError={() => {
            setPaymentError("Failed to load payment gateway. Please try again.");
            setIsProcessing(false);
          }}
        />
      )}
      <div className="container mx-auto px-6 max-w-6xl">

        <Link
          href="/shop"
          className="inline-flex items-center gap-2 text-text-secondary hover:text-text transition-colors mb-10 group"
        >
          <ChevronLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          <span className="font-sans text-xs tracking-widest uppercase">Return to Shop</span>
        </Link>

        <h1 className="font-serif text-4xl md:text-5xl text-text mb-12">Checkout</h1>

        {/* Progress */}
        <div className="flex items-center gap-4 mb-16 border-b border-line pb-8">
          {["Address", "Payment"].map((s, i) => (
            <div key={s} className="flex items-center gap-4">
              <div
                className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center font-sans text-xs transition-colors",
                  (i === 0 && step === "address") || (i === 1 && step === "payment")
                    ? "bg-accent text-black"
                    : i === 0 && step === "payment"
                      ? "bg-surface-200 text-text"
                      : "bg-surface-50 text-text-muted border border-line"
                )}
              >
                {i + 1}
              </div>
              <span
                className={cn(
                  "font-sans text-xs tracking-widest uppercase",
                  (i === 0 && step === "address") || (i === 1 && step === "payment")
                    ? "text-text"
                    : "text-text-muted"
                )}
              >
                {s}
              </span>
              {i < 1 && <div className="w-8 h-[1px] bg-surface-200 mx-2" />}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-16">
          {/* Left: Form */}
          <div className="lg:col-span-7">
            {step === "address" && (
              <motion.form
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                onSubmit={handleSubmit(onAddressSubmit)}
                className="space-y-6"
              >
                <div className="flex items-center gap-3 mb-8 pb-4 border-b border-line">
                  <MapPin className="w-5 h-5 text-accent" />
                  <h2 className="font-serif text-2xl text-text">Shipping Details</h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="md:col-span-2">
                    <label className="block font-sans text-xs tracking-widest uppercase text-text-secondary mb-2">Full Name</label>
                    <input
                      {...register("full_name")}
                      className="w-full bg-surface-50 border border-line rounded-none px-4 py-4 text-text font-sans text-sm focus:outline-none focus:border-accent/50 transition-colors"
                      placeholder="Your full name"
                    />
                    {errors.full_name && <p className="text-red-400 text-xs mt-2">{errors.full_name.message}</p>}
                  </div>

                  <div className="md:col-span-2">
                    <label className="block font-sans text-xs tracking-widest uppercase text-text-secondary mb-2">Phone</label>
                    <input
                      {...register("phone")}
                      className="w-full bg-surface-50 border border-line rounded-none px-4 py-4 text-text font-sans text-sm focus:outline-none focus:border-accent/50 transition-colors"
                      placeholder="+91 XXXXX XXXXX"
                    />
                    {errors.phone && <p className="text-red-400 text-xs mt-2">{errors.phone.message}</p>}
                  </div>

                  <div className="md:col-span-2">
                    <label className="block font-sans text-xs tracking-widest uppercase text-text-secondary mb-2">Address Line 1</label>
                    <input
                      {...register("address_line1")}
                      className="w-full bg-surface-50 border border-line rounded-none px-4 py-4 text-text font-sans text-sm focus:outline-none focus:border-accent/50 transition-colors"
                      placeholder="Street address"
                    />
                    {errors.address_line1 && <p className="text-red-400 text-xs mt-2">{errors.address_line1.message}</p>}
                  </div>

                  <div className="md:col-span-2">
                    <label className="block font-sans text-xs tracking-widest uppercase text-text-secondary mb-2">Address Line 2 (Optional)</label>
                    <input
                      {...register("address_line2")}
                      className="w-full bg-surface-50 border border-line rounded-none px-4 py-4 text-text font-sans text-sm focus:outline-none focus:border-accent/50 transition-colors"
                      placeholder="Apartment, suite, etc."
                    />
                  </div>

                  <div>
                    <label className="block font-sans text-xs tracking-widest uppercase text-text-secondary mb-2">City</label>
                    <input
                      {...register("city")}
                      className="w-full bg-surface-50 border border-line rounded-none px-4 py-4 text-text font-sans text-sm focus:outline-none focus:border-accent/50 transition-colors"
                      placeholder="City"
                    />
                    {errors.city && <p className="text-red-400 text-xs mt-2">{errors.city.message}</p>}
                  </div>

                  <div>
                    <label className="block font-sans text-xs tracking-widest uppercase text-text-secondary mb-2">State</label>
                    <input
                      {...register("state")}
                      className="w-full bg-surface-50 border border-line rounded-none px-4 py-4 text-text font-sans text-sm focus:outline-none focus:border-accent/50 transition-colors"
                      placeholder="State"
                    />
                    {errors.state && <p className="text-red-400 text-xs mt-2">{errors.state.message}</p>}
                  </div>

                  <div>
                    <label className="block font-sans text-xs tracking-widest uppercase text-text-secondary mb-2">Postal Code</label>
                    <input
                      {...register("postal_code")}
                      className="w-full bg-surface-50 border border-line rounded-none px-4 py-4 text-text font-sans text-sm focus:outline-none focus:border-accent/50 transition-colors"
                      placeholder="110001"
                    />
                    {errors.postal_code && <p className="text-red-400 text-xs mt-2">{errors.postal_code.message}</p>}
                  </div>

                  <div>
                    <label className="block font-sans text-xs tracking-widest uppercase text-text-secondary mb-2">Country</label>
                    <input
                      {...register("country")}
                      disabled
                      className="w-full bg-surface-50/50 text-text-muted border border-line rounded-none px-4 py-4 font-sans text-sm cursor-not-allowed"
                    />
                  </div>
                </div>

                <button type="submit" className="w-full py-5 bg-text text-surface font-sans font-bold text-sm uppercase tracking-widest hover:bg-text/90 transition-colors mt-8">
                  Continue to Payment
                </button>
              </motion.form>
            )}

            {step === "payment" && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
              >
                <div className="flex items-center gap-3 mb-8 pb-4 border-b border-line">
                  <CreditCard className="w-5 h-5 text-accent" />
                  <h2 className="font-serif text-2xl text-text">Payment Method</h2>
                </div>

                <div className="text-center py-16 bg-surface-50 border border-line">
                  <Lock className="w-8 h-8 text-accent mx-auto mb-6" />
                  <p className="font-sans text-text-secondary text-sm max-w-sm mx-auto mb-8 leading-relaxed">
                    You&apos;ll be redirected to Razorpay&apos;s secure payment gateway to complete your transaction.
                  </p>

                  {paymentError && (
                    <div className="mb-6 mx-8 p-4 bg-red-500/10 border border-red-500/20 text-red-400 font-sans text-sm">
                      {paymentError}
                    </div>
                  )}

                  <button
                    onClick={handlePayment}
                    disabled={isProcessing}
                    className="w-full max-w-xs mx-auto py-5 bg-text text-surface font-sans font-bold text-sm uppercase tracking-widest hover:bg-text/90 transition-colors block"
                  >
                    {isProcessing ? "Processing..." : `Pay ${formatPrice(cartTotal)}`}
                  </button>

                  <button
                    onClick={() => setStep("address")}
                    className="mt-8 font-sans text-xs tracking-widest uppercase text-text-muted hover:text-text transition-colors"
                  >
                    ← Return to Address
                  </button>
                </div>
              </motion.div>
            )}
          </div>

          {/* Right: Order Summary */}
          <div className="lg:col-span-5">
            <div className="sticky top-32 bg-surface-50 border border-line p-8">
              <h3 className="font-serif text-2xl text-text mb-8">Order Summary</h3>

              <div className="space-y-6 mb-8">
                {items.map((item) => (
                  <div key={`${item.product.id}-${JSON.stringify(item.variant)}`} className="flex gap-4">
                    <div className="relative w-16 h-20 bg-surface-100 shrink-0 border border-line">
                      {item.product.images[0] && (
                        <Image src={item.product.images[0]} alt="" fill sizes="64px" className="object-cover" />
                      )}
                    </div>
                    <div className="flex-1 flex flex-col justify-center">
                      <p className="font-serif text-text mb-1">{item.product.name}</p>
                      <p className="font-sans text-text-muted text-xs uppercase tracking-widest">Qty: {item.quantity}</p>
                    </div>
                    <div className="flex items-center">
                      <span className="font-sans text-accent text-sm">{formatPrice(item.product.price * item.quantity)}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-line pt-6 space-y-4 font-sans text-sm">
                <div className="flex justify-between text-text-secondary">
                  <span>Subtotal</span>
                  <span className="text-text">{formatPrice(cartTotal)}</span>
                </div>
                <div className="flex justify-between text-text-secondary">
                  <span>Shipping</span>
                  <span className="text-text">{cartTotal >= 5000 ? "Complimentary" : formatPrice(199)}</span>
                </div>
                <div className="border-t border-line pt-6 flex justify-between items-center">
                  <span className="font-sans text-xs tracking-widest uppercase text-text">Total</span>
                  <span className="font-sans text-xl text-text">
                    {formatPrice(cartTotal + (cartTotal >= 5000 ? 0 : 199))}
                  </span>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
