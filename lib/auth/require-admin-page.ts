import "server-only";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Server-component variant of `requireAdmin`. Redirects unauthenticated users
 * to `/auth/login` and non-admin users to `/` (avoids leaking that the
 * `/admin` namespace exists to authenticated non-admins via a 403 page).
 *
 * Returns the admin user's id so the page can reuse it.
 */
export async function requireAdminPage(currentPath: string): Promise<{ userId: string }> {
    const supabase = createServerSupabaseClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect(`/auth/login?redirect=${encodeURIComponent(currentPath)}`);
    }

    const adminClient = createAdminClient();
    const { data: profile } = await adminClient
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

    if (!profile || profile.role !== "admin") {
        redirect("/");
    }

    return { userId: user.id };
}
