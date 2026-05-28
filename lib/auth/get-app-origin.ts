/**
 * Resolve the canonical app origin for OAuth and email-confirmation redirects.
 *
 * Prefers `process.env.NEXT_PUBLIC_APP_URL` (with any trailing slash stripped)
 * over `window.location.origin` so the redirect target is anchored to a value
 * we control, not whatever the browser claims its host is. This guards against
 * proxy / reverse-rewrite edge cases where `window.location.origin` drifts
 * away from the deployed origin.
 *
 * Browser-only — relies on `window`. Call from client components.
 */
export function getAppOrigin(): string {
  const fromEnv = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (fromEnv) return fromEnv;
  if (typeof window !== "undefined") return window.location.origin;
  // Server-side fallback — should rarely be hit since this helper is for
  // client OAuth wiring. Empty string keeps callers safe from `undefined`.
  return "";
}
