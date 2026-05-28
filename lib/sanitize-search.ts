/**
 * Shared search-input sanitizer for Supabase ILIKE / PostgREST `or` filters.
 *
 * Strips characters that have meaning in either context (`%`, `_`, `\` for
 * ILIKE; `,`, `(`, `)` for PostgREST `or` lists) and caps length to prevent
 * pathological pattern construction. Returns `null` when the input collapses
 * to empty so callers can skip the filter entirely.
 */
export const MAX_SEARCH_LEN = 100;

/** Strip ILIKE wildcards (`%`, `_`, `\`), trim, cap length. */
export function sanitizeIlike(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[%_\\]/g, "").trim();
  if (!cleaned) return null;
  return cleaned.slice(0, MAX_SEARCH_LEN);
}

/**
 * Sanitizer for PostgREST `or` filter values (e.g. `or(name.ilike.*x*,slug.ilike.*x*)`).
 * Strips ILIKE wildcards plus the comma/paren list separators that would
 * otherwise let user input break out of the value position.
 */
export function sanitizeOrFilter(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[%_\\,()]/g, "").trim();
  if (!cleaned) return null;
  return cleaned.slice(0, MAX_SEARCH_LEN);
}
