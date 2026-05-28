"use client";

/**
 * Client helper that asks the server's auth-throttle endpoint whether the
 * caller is allowed to attempt an auth action. Returns a structured result
 * so the form can show a useful error.
 *
 *   const t = await checkAuthThrottle("login");
 *   if (!t.allowed) {
 *     setError(t.message);
 *     return;
 *   }
 *   await supabase.auth.signInWithPassword(...);
 */
export type AuthThrottleAction = "login" | "register" | "password-reset";

export interface AuthThrottleResult {
    allowed: boolean;
    message?: string;
    retryAfterSeconds?: number;
}

export async function checkAuthThrottle(
    action: AuthThrottleAction
): Promise<AuthThrottleResult> {
    try {
        const res = await fetch("/api/auth/throttle", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action }),
        });
        if (res.status === 429) {
            const retry = Number(res.headers.get("Retry-After")) || 900;
            const data = await res.json().catch(() => null);
            return {
                allowed: false,
                message:
                    data?.error ??
                    "Too many auth attempts. Please try again later.",
                retryAfterSeconds: retry,
            };
        }
        if (!res.ok) {
            // Throttle service is down — fail OPEN so users can still log in.
            // Supabase Auth's own limiter is the authoritative defense.
            return { allowed: true };
        }
        return { allowed: true };
    } catch {
        // Network error — fail open. Supabase still has its own limit.
        return { allowed: true };
    }
}
