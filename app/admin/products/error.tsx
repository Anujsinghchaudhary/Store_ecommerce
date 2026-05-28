"use client";

import { useEffect } from "react";
import { AlertCircle, RotateCw } from "lucide-react";

export default function AdminProductsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[admin/products] Page error:", error);
  }, [error]);

  return (
    <div className="container mx-auto px-4 sm:px-6 py-16 max-w-3xl">
      <div className="border border-red-500/30 bg-red-500/5 rounded-md p-8 flex flex-col items-center text-center">
        <div className="w-12 h-12 rounded-full bg-red-500/10 flex items-center justify-center mb-4">
          <AlertCircle className="w-6 h-6 text-red-500" />
        </div>
        <h2 className="font-serif text-2xl text-text mb-2">
          Failed to load products
        </h2>
        <p className="text-text-secondary text-sm mb-6 max-w-md">
          Something went wrong while loading the admin products page. The error
          has been logged. You can try again, or check the server logs for
          details.
        </p>
        {error.digest && (
          <p className="text-text-muted text-xs font-mono mb-6">
            Reference: {error.digest}
          </p>
        )}
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-2 px-4 py-2 bg-cta text-white text-sm font-semibold rounded-md hover:bg-cta-dark transition-colors"
        >
          <RotateCw className="w-4 h-4" />
          Try again
        </button>
      </div>
    </div>
  );
}
