"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X, ShoppingBag, Search, User } from "lucide-react";
import { useCartStore } from "@/lib/store/cart";
import { useCart } from "@/lib/hooks/useCart";
import SearchModal from "@/components/ui/SearchModal";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { cn } from "@/lib/utils/cn";

const navLinks = [
  { label: "Shop All", href: "/shop" },
  { label: "Watches", href: "/shop?category=watches" },
  { label: "Leather", href: "/shop?category=leather" },
  { label: "Accessories", href: "/shop?category=accessories" },
  { label: "Fragrances", href: "/shop?category=fragrances" },
  { label: "Eyewear", href: "/shop?category=eyewear" },
  { label: "Collections", href: "/collections" },
];

export default function Header() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { openCart } = useCartStore();
  const { itemCount } = useCart();

  // Throttle the scroll handler with rAF so we re-render at most once per
  // animation frame rather than on every pixel of scroll.
  useEffect(() => {
    let rafId = 0;
    let queued = false;

    const tick = () => {
      queued = false;
      setIsScrolled(window.scrollY > 20);
    };

    const handleScroll = () => {
      if (queued) return;
      queued = true;
      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll(); // Check initial scroll
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <>
      {/* Announcement bar */}
      <div className="fixed top-0 inset-x-0 z-[51] bg-text text-surface text-center text-xs sm:text-[13px] font-medium tracking-wide py-2 px-4">
        Free shipping on orders over ₹5,000 &middot; Easy 30-day returns
      </div>

      <header
        className={cn(
          "fixed top-[32px] left-0 right-0 z-50 transition-all duration-300 bg-surface",
          isScrolled
            ? "shadow-sm border-b border-line"
            : "border-b border-line/60"
        )}
      >
        {/* Top utility row */}
        <div className="container mx-auto px-4 sm:px-6 flex items-center gap-4 h-16">
          {/* Mobile menu */}
          <button
            className="lg:hidden text-text/80 hover:text-text p-2 -ml-2"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="w-6 h-6 stroke-[1.5]" />
          </button>

          {/* Logo */}
          <Link href="/" className="shrink-0">
            <span className="font-serif text-2xl font-bold tracking-tight text-text hover:text-accent transition-colors duration-200">
              Grablt.
            </span>
          </Link>

          {/* Search - prominent */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="hidden md:flex items-center gap-3 flex-1 max-w-2xl mx-4 px-4 h-10 bg-surface-100 hover:bg-surface-200 border border-line rounded-full text-sm text-text-secondary transition-colors"
            aria-label="Search products"
          >
            <Search className="w-4 h-4 stroke-[1.75]" />
            <span>Search products, brands, categories…</span>
          </button>

          {/* Actions */}
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <button
              className="md:hidden text-text/80 hover:text-text p-2"
              onClick={() => setSearchOpen(true)}
              aria-label="Search"
            >
              <Search className="w-5 h-5 stroke-[1.5]" />
            </button>

            <ThemeToggle className="hidden sm:inline-flex" />

            <Link
              href="/account"
              className="hidden sm:inline-flex text-text/80 hover:text-text transition-colors p-2"
              aria-label="Account"
            >
              <User className="w-5 h-5 stroke-[1.5]" />
            </Link>

            <button
              className="text-text/80 hover:text-text transition-colors p-2 relative"
              onClick={openCart}
              aria-label="Cart"
              data-cart-icon
            >
              <ShoppingBag className="w-5 h-5 stroke-[1.5]" />
              <AnimatePresence>
                {itemCount > 0 && (
                  <motion.span
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 bg-accent text-white
                      text-[10px] font-bold rounded-full flex items-center justify-center"
                  >
                    {itemCount > 9 ? "9+" : itemCount}
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          </div>
        </div>

        {/* Category nav row */}
        <nav className="hidden lg:block border-t border-line">
          <div className="container mx-auto px-6 flex items-center gap-8 h-11 overflow-x-auto">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="relative text-[13px] font-medium tracking-wide text-text-secondary
                  hover:text-text transition-colors duration-200 whitespace-nowrap group py-2"
              >
                {link.label}
                <span className="absolute bottom-0 left-0 w-0 h-[2px] bg-accent transition-all duration-300 group-hover:w-full" />
              </Link>
            ))}
          </div>
        </nav>
      </header>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-[60] bg-surface lg:hidden flex flex-col"
          >
            <div className="flex justify-between items-center p-6 border-b border-line">
              <span className="font-serif text-2xl font-bold text-text">
                Grablt.
              </span>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="text-text/80 hover:text-text p-2"
                aria-label="Close menu"
              >
                <X className="w-6 h-6 stroke-[1.5]" />
              </button>
            </div>

            <nav className="flex flex-col p-6 gap-1">
              {navLinks.map((link, i) => (
                <motion.div
                  key={link.href}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.04 + 0.05, duration: 0.3 }}
                >
                  <Link
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="block font-sans text-lg font-medium text-text hover:text-accent transition-colors duration-200 py-3 border-b border-line"
                  >
                    {link.label}
                  </Link>
                </motion.div>
              ))}
            </nav>

            <div className="mt-auto p-6 border-t border-line bg-surface-50 flex items-center justify-between">
              <Link
                href="/account"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 text-text-secondary hover:text-text transition-colors"
              >
                <div className="w-10 h-10 rounded-full bg-surface-100 flex items-center justify-center">
                  <User className="w-5 h-5 stroke-[1.5]" />
                </div>
                <span className="font-sans font-medium">My Account</span>
              </Link>
              <ThemeToggle />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Search Modal */}
      <SearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
