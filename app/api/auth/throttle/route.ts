import { NextResponse } from "next/server";
import { z } from "zod";
import {
    rateLimitAsync,
    getClientIp,
    rateLimitHeaders,
} from "@/lib/rate-limit";
import { validateOrigin } from "@/lib/csrf";
import { auditLog, getRequestIp } from "@/lib/audit-log";

/**
 * Pre-flight throttle for auth attempts.
 *
 * Why this exists: the login / register pages call Supabase's auth API
 * directly from the browser (not through our API routes), so our existing
 * `rateLimit*` helpers can't see the request. This endpoint gives the
 * client a way to ask "may I attempt an auth call?" — if we say no, the
 * client surfaces a 429 to the user without ever touching Supabase Auth.
 *
 * Aligned with the auth guideline: 5 attempts per 15 minutes per IP, keyed
 * separately per action ("login" vs "register") so signup churn doesn't
 * starve sign-in attempts.
 *
 * This is only one of two limiters: Supabase Auth has its own server-side
 * limit, and is the source of truth. The browser pre-flight call here is
 * a UX optimization that also shaves off provider load during attacks.
 */

const AUTH_RATE_LIMIT = { limit: 5, windowMs: 15 * 60_000 };

const bodySchema = z.object({
    action: z.enum(["login", "register", "password-reset"]),
});

export async function POST(request: Request) {
    // CSRF check — only requests originating from our own pages should hit
    // this endpoint. Without it, a malicious site could burn through a user's
    // 5/15 budget by triggering throttle calls in their browser.
    if (!validateOrigin(request)) {
        auditLog({
            type: "csrf_rejected",
            ipAddress: getRequestIp(request),
            metadata: {
                endpoint: "/api/auth/throttle",
                origin: request.headers.get("origin"),
                referer: request.headers.get("referer"),
            },
        });
        return NextResponse.json(
            { error: "Request origin validation failed" },
            { status: 403 }
        );
    }

    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json(
            { error: "Invalid JSON body" },
            { status: 400 }
        );
    }

    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
        return NextResponse.json(
            { error: "Invalid request payload" },
            { status: 400 }
        );
    }

    const ip = getClientIp(request);
    const result = await rateLimitAsync(
        `auth-${parsed.data.action}:${ip}`,
        AUTH_RATE_LIMIT
    );
    const headers = rateLimitHeaders(result);

    if (!result.allowed) {
        const retryAfter = Math.max(
            1,
            Math.ceil((result.resetAt - Date.now()) / 1000)
        );
        auditLog({
            type: "rate_limited",
            ipAddress: ip,
            metadata: {
                endpoint: "/api/auth/throttle",
                action: parsed.data.action,
            },
        });
        return NextResponse.json(
            {
                error:
                    "Too many auth attempts. Please try again in 15 minutes.",
            },
            {
                status: 429,
                headers: { ...headers, "Retry-After": String(retryAfter) },
            }
        );
    }

    return NextResponse.json({ ok: true }, { status: 200, headers });
}
