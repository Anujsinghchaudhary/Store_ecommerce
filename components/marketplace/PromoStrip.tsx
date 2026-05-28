"use client";

import { useEffect, useState } from "react";
import { Sparkles, Truck, ShieldCheck, BadgePercent } from "lucide-react";

const messages = [
  { icon: BadgePercent, text: "Mega Sale · Up to 70% off sitewide" },
  { icon: Truck, text: "Free shipping on orders over ₹999" },
  { icon: Sparkles, text: "New arrivals dropped — check what's hot" },
  { icon: ShieldCheck, text: "100% secure payments · Easy 30-day returns" },
];

/**
 * Top-of-page promo strip that rotates through marketplace announcements.
 * Pure CSS opacity transition — no framer-motion, no layout thrash.
 */
export default function PromoStrip() {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setIdx((i) => (i + 1) % messages.length), 4000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="bg-cta text-white text-xs sm:text-sm font-medium tracking-wide overflow-hidden">
      <div className="container mx-auto px-4 sm:px-6 h-9 flex items-center justify-center">
        {/* Stacked messages — only one visible at a time via CSS opacity */}
        <div className="relative h-5 w-full max-w-md flex items-center justify-center">
          {messages.map(({ icon: Icon, text }, i) => (
            <span
              key={i}
              className={`absolute inset-0 flex items-center justify-center gap-2 transition-opacity duration-500 ${
                i === idx ? "opacity-100" : "opacity-0 pointer-events-none"
              }`}
              aria-hidden={i === idx ? undefined : true}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{text}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
