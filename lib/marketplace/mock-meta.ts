/**
 * Deterministic fake review/sales metadata.
 *
 * The DB schema doesn't (yet) have rating or sold-count columns. To make the
 * marketplace UI feel populated without faking data on every render, we derive
 * stable values from the product id. Same id → same numbers, every time.
 *
 * When we later add `rating` and `sold_count` columns to `products`, swap the
 * call sites to read from the row instead of these helpers — no UI change.
 */

function hash(id: string): number {
  let h = 2166136261 >>> 0; // FNV-1a basis
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** Returns a rating between 3.6 and 4.9, in 0.1 increments. */
export function ratingFor(id: string): number {
  const h = hash(id);
  // 14 buckets → 3.6..4.9 (3.6 + n*0.1)
  const buckets = 14;
  const idx = h % buckets;
  return Math.round((3.6 + idx * 0.1) * 10) / 10;
}

/** Returns a fake review count between 50 and ~3500, biased toward the lower end. */
export function reviewCountFor(id: string): number {
  const h = hash(id);
  const skew = (h >>> 8) % 1000; // 0..999
  // log-ish skew so most values land below 800
  const base = 50 + Math.round(Math.pow(skew, 1.6) / 4);
  return Math.min(3500, base);
}

/** Returns a "X sold" number between 100 and 12000, again deterministic. */
export function soldCountFor(id: string): number {
  const h = hash(id);
  const skew = (h >>> 16) % 1500;
  const base = 100 + Math.round(Math.pow(skew, 1.5) / 3);
  return Math.min(12000, base);
}

/** Pretty-print a sold count: 8742 → "8.7k+". */
export function formatCount(n: number): string {
  if (n >= 1000) {
    const k = n / 1000;
    return `${k.toFixed(k >= 10 ? 0 : 1)}k+`;
  }
  return `${n}+`;
}

/** Returns a stock-urgency label deterministically. Roughly 1-in-5 products show one. */
export function urgencyLabelFor(id: string): string | null {
  const h = hash(id);
  const bucket = h % 25;
  if (bucket < 2) return `Only ${1 + (h % 4)} left!`;
  if (bucket < 5) return "Selling fast";
  return null;
}
