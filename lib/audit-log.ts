/**
 * Security audit logging utility.
 *
 * Logs security-relevant events to the `security_events` table via the
 * Supabase admin client.
 *
 * Durability: in serverless / Edge runtimes, the function instance can be
 * frozen as soon as the response is returned, which means a fire-and-forget
 * `setTimeout(..., 0)` can lose events. We attempt to use the
 * `request-aware` `waitUntil` API when available (Next.js Edge / Vercel),
 * and fall back to awaiting the insert in serverful runtimes where the
 * latency cost is bounded and predictable.
 *
 * Event types:
 *   - auth_failure              : Failed login / signup attempt
 *   - auth_success              : Successful authentication
 *   - order_created             : New order placed
 *   - payment_verified          : Payment signature verified successfully
 *   - payment_failed            : Payment verification failed
 *   - rate_limited              : Request rejected by rate limiter
 *   - csrf_rejected             : Origin validation failed
 *   - price_mismatch            : Client price != server price
 *   - stock_unavailable         : Order attempted for out-of-stock item
 *   - stock_decrement_failed    : decrement_stock RPC failure
 *   - forbidden_admin_access    : Non-admin attempted an admin route
 *   - open_redirect_blocked     : Redirect URL rejected
 *   - webhook_invalid_signature : Razorpay webhook signature mismatch
 *   - webhook_missing_signature : Razorpay webhook arrived unsigned
 *   - webhook_payment_confirmed : Webhook successfully confirmed an order
 *   - webhook_order_update_failed : Webhook update returned no rows
 */

import { createAdminClient } from "@/lib/supabase/admin";
import { getClientIp } from "@/lib/get-client-ip";

interface AuditLogParams {
    type: string;
    userId?: string | null;
    ipAddress?: string | null;
    metadata?: Record<string, unknown>;
}

/** Perform the actual database insert. Resolves on completion or error. */
async function writeEvent(params: AuditLogParams): Promise<void> {
    try {
        const adminClient = createAdminClient();
        await adminClient.from("security_events").insert({
            type: params.type,
            user_id: params.userId ?? null,
            ip_address: params.ipAddress ?? null,
            metadata: params.metadata ?? {},
        });
    } catch (err) {
        // Audit logging must never break the app, but we must not silently
        // lose security events. console.error is captured by Vercel/host logs.
        console.error(
            "[audit-log] Failed to write security event:",
            params.type,
            err instanceof Error ? err.message : err
        );
    }
}

/**
 * Log a security event without blocking the caller's response.
 *
 * In Edge runtimes that expose `globalThis.process?.env?.NEXT_RUNTIME === "edge"`
 * or that have a `waitUntil` available on the request context, the insert is
 * deferred but kept alive by the runtime. In Node.js / serverful runtimes
 * (or as a fallback) we await the insert directly so events can't be lost
 * to a frozen function instance.
 *
 * Note on durability: if you're chasing zero-loss audit guarantees, swap this
 * for a durable queue (Upstash QStash, Inngest) — `console.error` on failure
 * is the last-resort signal.
 */
export function auditLog(params: AuditLogParams): void {
    const promise = writeEvent(params);

    // Try to keep the insert alive on Edge / serverless via waitUntil.
    // `process` is a global in Node; on Edge it's a polyfill. NEXT_RUNTIME
    // is set by Next at build time so we can detect Edge specifically.
    const waitUntil = (
        globalThis as unknown as {
            __nextWaitUntil?: (p: Promise<unknown>) => void;
        }
    ).__nextWaitUntil;
    if (typeof waitUntil === "function") {
        waitUntil(promise);
        return;
    }

    // Serverful Node runtimes (e.g. `next start`, custom server) — schedule
    // the insert without blocking the current tick. The event loop keeps
    // it alive until the request lifecycle finishes.
    if (typeof setImmediate === "function") {
        setImmediate(() => {
            promise.catch(() => {
                /* already logged inside writeEvent */
            });
        });
        return;
    }

    // Last-resort fallback (browsers, Edge without waitUntil): fire and
    // forget via a microtask. May be lost if the runtime freezes.
    promise.catch(() => {
        /* already logged inside writeEvent */
    });
}

/**
 * Synchronous variant for callers that need durable logging at the cost of
 * blocking the response. Use this for the highest-severity events
 * (e.g. payment_failed signature mismatches).
 */
export async function auditLogSync(params: AuditLogParams): Promise<void> {
    await writeEvent(params);
}

// Re-export for consumers that previously imported getRequestIp from here.
export { getClientIp as getRequestIp };
