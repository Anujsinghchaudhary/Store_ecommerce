import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Not Found | Grablt",
  description: "The requested page could not be found.",
};

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center px-6 relative overflow-hidden bg-surface">
      {/* Abstract blurred orb */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[80vw] h-[80vw] max-w-[800px] max-h-[800px] bg-accent/5 blur-[120px] rounded-full pointer-events-none" />

      <div className="relative z-10 text-center max-w-lg mx-auto">
        <h1 className="font-serif text-[150px] md:text-[200px] leading-none text-text/5 font-bold select-none mb-0 tracking-tighter">
          404
        </h1>
        
        <div className="relative -mt-16 md:-mt-24">
          <h2 className="font-serif text-3xl md:text-4xl text-text mb-6">Page Not Found</h2>
          <p className="font-sans text-sm text-text-muted leading-relaxed mb-12 max-w-sm mx-auto">
            The page you are looking for has been removed, relocated, or does not exist.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
            <Link 
              href="/shop" 
              className="font-sans text-sm tracking-widest uppercase text-text hover:text-accent border-b border-white hover:border-accent pb-1 transition-colors"
            >
              Explore Collection
            </Link>
            <Link 
              href="/" 
              className="font-sans text-sm tracking-widest uppercase text-text-muted hover:text-text transition-colors"
            >
              Return Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
