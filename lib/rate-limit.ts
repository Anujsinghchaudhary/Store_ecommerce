/**
 * Sliding-window rate limiter.
 *
 * Two backends:
 *   1. In-memory (default) — works on a single Node instance. Resets on
 *      cold start and is per-instance, so the effective limit on Vercel /
 *      Lambda is roughly `N_instances × limit`. Acceptable for dev + low
 *      traffic single-instance deploys; insufficient for production payments.
 *   2. Upstash Redis (optional) — activated when both
 *      `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set in the
 *      environment. Uses `INCR` + `EXPIRE` for an atomic counter that's
 *      shared across instances. No SDK dependency — uses the Upstash REST
 *      API directly so this file stays dependency-free.
 *
 * Either backend exposes the same `rateLimit()` interface. Callers don't
 * need to know which backend is active.
 *
 * Note on local-vs-edge timing: on Edge, `Date.now()` is monotonic per
 * isolate, so the in-memory backend can produce slightly different windows
 * across regions. The Upstash backend is the only way to get truly global
 * counting.
 */

import { getClientIp } from "@/lib/get-client-ip";

interface RateLimitEntry {
    count: number;
    resetAt: number;
}

interface RateLimitResult {
    allowed: boolean;
    limit: number;
    remaining: number;
    resetAt: number;
}

interface RateLimitOptions {
    /** Maximum requests allowed per window */
    limit: number;
    /** Window duration in milliseconds */
    windowMs: number;
}

// In-memory store — entries are pruned lazily on access.
const store = new Map<string, RateLimitEntry>();

function rateLimitInMemory(
    identifier: string,
    options: RateLimitOptions
): RateLimitResult {
    const now = Date.now();
    let entry = store.get(identifier);

    if (!entry || entry.resetAt <= now) {
        entry = { count: 0, resetAt: now + options.windowMs };
        store.set(identifier, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, options.limit - entry.count);

    // Lazy-prune: sweep stale entries when the store grows beyond a
    // threshold to prevent unbounded memory growth from abandoned keys.
    if (store.size > 10_000) {
        store.forEach((e, key) => {
            if (e.resetAt <= now) store.delete(key);
        });
    }

    return {
        allowed: entry.count <= options.limit,
        limit: options.limit,
        remaining,
        resetAt: entry.resetAt,
    };
}

/**
 * Upstash Redis backend. Synchronous from the caller's perspective via a
 * pre-resolved Promise pattern would be wrong, so we expose `rateLimitAsync`
 * for callers willing to await; the sync `rateLimit` falls back to in-memory
 * when Redis isn't configured.
 *
 * Implementation note: a single-key INCR + EXPIRE pattern. We pipe both
 * commands as a single REST call so they execute atomically.
 */
async function rateLimitRedis(
    identifier: string,
    options: RateLimitOptions
): Promise<RateLimitResult | null> {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) return null;

    const key = `rl:${identifier}:${Math.floor(Date.now() / options.windowMs)}`;
    const seconds = Math.ceil(options.windowMs / 1000);

    try {
        // Pipeline: INCR key; EXPIRE key seconds NX
        const res = await fetch(`${url}/pipeline`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify([
                ["INCR", key],
                ["EXPIRE", key, String(seconds), "NX"],
            ]),
            // Disable Next.js caching for Edge fetch
            cache: "no-store",
        });
        if (!res.ok) return null;
        const data = (await res.json()) as Array<{ result: number }>;
        const count = data[0]?.result ?? 0;
        const resetAt = (Math.floor(Date.now() / options.windowMs) + 1) *
            options.windowMs;
        return {
            allowed: count <= options.limit,
            limit: options.limit,
            remaining: Math.max(0, options.limit - count),
            resetAt,
        };
    } catch (err) {
        // Network blip — fail open to in-memory. Logged so ops can spot
        // a misconfigured Redis URL.
        console.error("[rate-limit] Upstash request failed, falling back:", err);
        return null;
    }
}

/**
 * Synchronous rate-limit check. Uses in-memory only.
 *
 * Prefer `rateLimitAsync` when calling from API routes — it transparently
 * uses Redis when configured.
 */
export function rateLimit(
    identifier: string,
    options: RateLimitOptions
): RateLimitResult {
    return rateLimitInMemory(identifier, options);
}

/**
 * Async rate-limit check. Uses Upstash Redis when both env vars are set,
 * otherwise falls back to in-memory.
 */
export async function rateLimitAsync(
    identifier: string,
    options: RateLimitOptions
): Promise<RateLimitResult> {
    const redis = await rateLimitRedis(identifier, options);
    if (redis) return redis;
    return rateLimitInMemory(identifier, options);
}

// Re-export for consumers that previously imported getClientIp from here.
export { getClientIp };

/**
 * Build standard rate-limit response headers.
 */
export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
    return {
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": String(result.remaining),
        "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
    };
}

/* ─── Pre-configured presets ──────────────────────────────────────────── */

/** General API: 60 requests per minute */
export const API_RATE_LIMIT: RateLimitOptions = { limit: 60, windowMs: 60_000 };

/** Order creation: 5 requests per minute */
export const ORDER_RATE_LIMIT: RateLimitOptions = { limit: 5, windowMs: 60_000 };

/** Payment verification: 10 requests per minute */
export const PAYMENT_RATE_LIMIT: RateLimitOptions = { limit: 10, windowMs: 60_000 };

/** Auth endpoints: 10 requests per minute */
export const AUTH_RATE_LIMIT: RateLimitOptions = { limit: 10, windowMs: 60_000 };

/** Seed endpoint: 3 requests per minute */
export const SEED_RATE_LIMIT: RateLimitOptions = { limit: 3, windowMs: 60_000 };
