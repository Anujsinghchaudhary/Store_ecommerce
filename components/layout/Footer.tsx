import Link from "next/link";

export default function Footer() {
  return (
    <footer className="bg-surface-50 border-t border-line pt-20 pb-10">
      <div className="container mx-auto px-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-20">

          {/* Brand */}
          <div className="flex flex-col gap-6">
            <Link href="/" className="font-serif text-3xl font-bold tracking-tight text-text">
              Grablt.
            </Link>
            <p className="text-text-secondary font-sans text-sm leading-relaxed max-w-xs">
              Curated essentials, watches, leather goods, accessories and more. Quality you can feel, prices you can trust.
            </p>
          </div>

          {/* Shop */}
          <div className="flex flex-col gap-6">
            <h3 className="font-sans text-sm font-semibold tracking-wider text-text uppercase">Shop</h3>
            <div className="flex flex-col gap-3">
              <Link href="/collections/new-arrivals" className="text-text-secondary hover:text-accent transition-colors font-sans text-sm w-fit">New Arrivals</Link>
              <Link href="/collections/best-sellers" className="text-text-secondary hover:text-accent transition-colors font-sans text-sm w-fit">Best Sellers</Link>
              <Link href="/collections" className="text-text-secondary hover:text-accent transition-colors font-sans text-sm w-fit">All Collections</Link>
              <Link href="/shop" className="text-text-secondary hover:text-accent transition-colors font-sans text-sm w-fit">Shop All</Link>
            </div>
          </div>

          {/* Help */}
          <div className="flex flex-col gap-6">
            <h3 className="font-sans text-sm font-semibold tracking-wider text-text uppercase">Help</h3>
            <div className="flex flex-col gap-3">
              <Link href="/faq" className="text-text-secondary hover:text-accent transition-colors font-sans text-sm w-fit">FAQ</Link>
              <Link href="/shipping" className="text-text-secondary hover:text-accent transition-colors font-sans text-sm w-fit">Shipping & Returns</Link>
              <Link href="/contact" className="text-text-secondary hover:text-accent transition-colors font-sans text-sm w-fit">Contact Us</Link>
              <Link href="/track-order" className="text-text-secondary hover:text-accent transition-colors font-sans text-sm w-fit">Track Order</Link>
            </div>
          </div>

          {/* Newsletter — placeholder until the backend is wired up. */}
          <div className="flex flex-col gap-6">
            <h3 className="font-sans text-sm font-semibold tracking-wider text-text uppercase">Newsletter</h3>
            <p className="text-text-secondary font-sans text-sm">
              Newsletter coming soon. Follow us on Instagram or Twitter for the
              latest drops and offers.
            </p>
            <div className="relative mt-2 opacity-60">
              <input
                type="email"
                disabled
                placeholder="Newsletter coming soon…"
                aria-label="Newsletter signup (coming soon)"
                className="w-full bg-transparent border-b border-line pb-2 text-text placeholder:text-text-muted focus:outline-none font-sans text-sm cursor-not-allowed"
              />
              <span
                className="absolute right-0 bottom-2 text-text-muted font-sans text-xs uppercase tracking-wider font-semibold"
                aria-hidden="true"
              >
                Soon
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col md:flex-row justify-between items-center gap-6 pt-8 border-t border-line">
          <p className="text-text-muted font-sans text-xs">
            &copy; {new Date().getFullYear()} Grablt. All rights reserved.
          </p>
          <div className="flex items-center gap-6 flex-wrap justify-center">
            <Link href="/privacy" className="text-text-muted hover:text-text transition-colors font-sans text-xs">Privacy Policy</Link>
            <Link href="/terms" className="text-text-muted hover:text-text transition-colors font-sans text-xs">Terms of Service</Link>
            <Link href="https://instagram.com" target="_blank" rel="noopener noreferrer" className="text-text-muted hover:text-text transition-colors font-sans text-xs">Instagram</Link>
            <Link href="https://twitter.com" target="_blank" rel="noopener noreferrer" className="text-text-muted hover:text-text transition-colors font-sans text-xs">Twitter</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
