"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils/cn";

/**
 * Floating "back to top" pill. Shown only after the user scrolls past 400px.
 *
 * No JS animation library — opacity/scale/translate transitions are pure
 * CSS so the runtime cost is essentially zero, and the component honours
 * the global `prefers-reduced-motion` rule in `globals.css`.
 */
export default function BackToTop() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setIsVisible(window.scrollY > 400);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Back to top"
      aria-hidden={!isVisible}
      tabIndex={isVisible ? 0 : -1}
      className={cn(
        "fixed bottom-6 right-6 z-50 w-11 h-11 rounded-full grid place-items-center",
        "bg-text text-surface shadow-lg ring-1 ring-line",
        "transition-all duration-300 ease-out",
        "hover:bg-cta hover:text-white hover:-translate-y-0.5",
        isVisible
          ? "opacity-100 scale-100 translate-y-0"
          : "opacity-0 scale-90 translate-y-3 pointer-events-none"
      )}
    >
      <ArrowUp className="w-5 h-5" />
    </button>
  );
}
