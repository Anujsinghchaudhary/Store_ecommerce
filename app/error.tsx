"use client";

import { useEffect } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { AlertCircle, RefreshCw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log to error monitoring service in production
    if (process.env.NODE_ENV === "production") {
      // TODO: wire up Sentry.captureException(error) here
    }
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-gradient-editorial" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_rgba(200,169,126,0.06)_0%,_transparent_60%)]" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="relative z-10 text-center max-w-lg"
      >
        <div className="w-20 h-20 rounded-full bg-red-500/10 flex items-center justify-center mx-auto mb-8">
          <AlertCircle className="w-10 h-10 text-red-400" aria-hidden="true" />
        </div>

        <h1 className="editorial-heading text-display-md mb-4">
          Something went wrong
        </h1>

        <p className="text-text-secondary leading-relaxed mb-8">
          We encountered an unexpected error. Please try again or return to the
          homepage.
        </p>

        {error.digest && (
          <p className="text-text-muted text-xs mb-8 font-mono">
            Error ID: {error.digest}
          </p>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <button
            onClick={reset}
            className="btn-primary flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Try Again
          </button>
          <Link href="/" className="btn-outline">
            Go Home
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
