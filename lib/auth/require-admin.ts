import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { auditLog, getRequestIp } from "@/lib/audit-log";

/**
 * Result of `requireAdmin`:
 *   - `{ ok: true, userId }`           → caller is an authenticated admin
 *   - `{ ok: false, response }`        → caller failed; return `response` directly
 *
 * The check is done against `profiles.role = 'admin'` using the admin Supabase
 * client (RLS-bypassing) so an attacker cannot hide their own role via RLS.
 * Calling code MUST handle the `!ok` branch by returning the supplied response.
 */
export type RequireAdminResult =
    | { ok: true; userId: string }
    | { ok: false; response: NextResponse };

/**
 * Authenticate the current request and assert that the user has the `admin` role.
 *
 * Logs a `forbidden_admin_access` audit event on any failure (missing auth,
 * missing profile, non-admin role) so we have a paper trail of probing attempts.
 *
 * Usage in a route handler:
 *
 *   const guard = await requireAdmin(request);
 *   if (!guard.ok) return guard.response;
 *   // ... privileged work using guard.userId
 */
export async function requireAdmin(request: Request): Promise<RequireAdminResult> {
    const supabase = createServerSupabaseClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        auditLog({
            type: "forbidden_admin_access",
            ipAddress: getRequestIp(request),
            metadata: { reason: "no_session", path: new URL(request.url).pathname },
        });
        return {
            ok: false,
            response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
        };
    }

    // Use the service-role client so a future RLS misconfiguration on `profiles`
    // can't accidentally hide the role column from the check.
    const adminClient = createAdminClient();
    const { data: profile, error } = await adminClient
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

    if (error || !profile || profile.role !== "admin") {
        auditLog({
            type: "forbidden_admin_access",
            userId: user.id,
            ipAddress: getRequestIp(request),
            metadata: {
                reason: error ? "profile_lookup_failed" : !profile ? "no_profile" : "not_admin",
                path: new URL(request.url).pathname,
            },
        });
        return {
            ok: false,
            response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
        };
    }

    return { ok: true, userId: user.id };
}
